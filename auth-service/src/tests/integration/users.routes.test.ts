import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

import { app } from "../../app.js";
import {
    getUserByEmail,
    getUserById,
    getAllUsers,
    updateUserRole,
    getUserWithPasswordById,
    updateUserPassword,
} from "../../repositories/UserRepository.js";
import { publishMessage } from "../../config/rabbitmq.js";
import { createHashedPassword } from "../../utils/bcrypt.js";
import { authCookie, tokenFromSetCookie } from "../helpers/auth.js";
import type { User } from "../../models/User.js";

// Banco e RabbitMQ simulados; o resto da aplicação é real
vi.mock("../../repositories/UserRepository.js");
vi.mock("../../config/rabbitmq.js");

// Como o getUserById devolve: sem o hash
const ana = { id: 1, name: "Ana", email: "ana@empresa.com", role: "agent" } as unknown as User;

// Como o getUserWithPasswordById devolve: com o hash real da senha temporária.
// O await fica no topo do arquivo porque o callback do describe não é assíncrono.
const userWithPassword = {
    id: 1,
    name: "Ana",
    email: "ana@empresa.com",
    role: "agent",
    hashedPassword: await createHashedPassword("senha-temporaria"),
    mustChangePassword: true,
} as unknown as User;

const adminCookie = () => authCookie(10, "admin");
const customerCookie = () => authCookie(20, "customer");

beforeEach(() => {
    vi.resetAllMocks();
});

describe("GET /api/users/me", () => {
    it("responde 401 sem o cookie de autenticação", async () => {
        const res = await request(app).get("/api/users/me");

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: "Você não está autenticado. Faça login para continuar." });
    });

    it("responde 401 com um token inválido", async () => {
        const res = await request(app).get("/api/users/me").set("Cookie", "token=token-adulterado");

        expect(res.status).toBe(401);
        expect(res.body).toEqual({ error: "Sessão inválida ou expirada. Faça login novamente." });
    });

    it("responde 200 com o usuário logado", async () => {
        vi.mocked(getUserById).mockResolvedValue(ana);

        const res = await request(app).get("/api/users/me").set("Cookie", authCookie(1, "agent"));

        expect(res.status).toBe(200);
        expect(res.body.data).toEqual({ id: 1, name: "Ana", email: "ana@empresa.com", role: "agent" });
        expect(getUserById).toHaveBeenCalledWith(1); // o id vem do token
    });
});

describe("GET /api/users", () => {
    it("responde 403 para quem não é admin", async () => {
        const res = await request(app).get("/api/users").set("Cookie", customerCookie());

        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: "Você não tem permissão para concluir esta ação." });
        expect(getAllUsers).not.toHaveBeenCalled();
    });

    it("responde 200 com a lista para o admin", async () => {
        vi.mocked(getAllUsers).mockResolvedValue([ana]);

        const res = await request(app).get("/api/users").set("Cookie", adminCookie());

        expect(res.status).toBe(200);
        expect(res.body.data).toEqual([{ id: 1, name: "Ana", email: "ana@empresa.com", role: "agent" }]);
    });
});

describe("POST /api/users", () => {
    const body = {
        name: "Bruno",
        email: "bruno@empresa.com",
        role: "agent",
        password: "senha123",
        confirmPassword: "senha123",
    };

    it("responde 409 quando o e-mail já está cadastrado", async () => {
        vi.mocked(getUserByEmail).mockResolvedValue(ana);

        const res = await request(app).post("/api/users").set("Cookie", adminCookie()).send(body);

        expect(res.status).toBe(409);
        expect(res.body).toEqual({ error: "E-mail já cadastrado." });
        expect(publishMessage).not.toHaveBeenCalled();
    });

    it("responde 422 quando as senhas não conferem", async () => {
        const res = await request(app)
            .post("/api/users")
            .set("Cookie", adminCookie())
            .send({ ...body, confirmPassword: "outra-senha" });

        expect(res.status).toBe(422);
        expect(res.body.details).toContain("As senhas estão diferentes.");
        expect(getUserByEmail).not.toHaveBeenCalled();
    });

    it("responde 403 quando quem tenta criar não é admin", async () => {
        const res = await request(app).post("/api/users").set("Cookie", customerCookie()).send(body);

        expect(res.status).toBe(403);
        expect(getUserByEmail).not.toHaveBeenCalled();
    });
});

describe("PATCH /api/users/:id/role", () => {
    it("responde 403 quando o admin tenta alterar o próprio papel", async () => {
        // o adminCookie é do usuário de id 10
        const res = await request(app)
            .patch("/api/users/10/role")
            .set("Cookie", adminCookie())
            .send({ role: "agent" });

        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: "Usuário administrador não pode alterar o próprio papel." });
        expect(getUserById).not.toHaveBeenCalled();
        expect(updateUserRole).not.toHaveBeenCalled();
        expect(publishMessage).not.toHaveBeenCalled();
    });

    it("responde 404 quando o usuário não existe", async () => {
        vi.mocked(getUserById).mockResolvedValue(null);

        const res = await request(app)
            .patch("/api/users/9999/role")
            .set("Cookie", adminCookie())
            .send({ role: "agent" });

        expect(res.status).toBe(404);
        expect(res.body).toEqual({ error: "Usuário não encontrado." });
        expect(updateUserRole).not.toHaveBeenCalled();
    });

    it("responde 422 quando o id não é um número", async () => {
        const res = await request(app)
            .patch("/api/users/abc/role")
            .set("Cookie", adminCookie())
            .send({ role: "agent" });

        expect(res.status).toBe(422);
        expect(res.body.details).toContain("Insira um id válido.");
        expect(getUserById).not.toHaveBeenCalled();
    });

    it("responde 200, atualiza e publica o evento quando tudo está certo", async () => {
        vi.mocked(getUserById).mockResolvedValue(ana);

        const res = await request(app)
            .patch("/api/users/1/role")
            .set("Cookie", adminCookie())
            .send({ role: "supervisor" });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ msg: "Papel do usuário atualizado com sucesso." });
        expect(updateUserRole).toHaveBeenCalledWith({ id: 1, role: "supervisor" });
        expect(publishMessage).toHaveBeenCalledWith("user_role_updated", { id: 1, role: "supervisor" });
    });
});

describe("troca de senha obrigatória", () => {
    // Usuário recém-criado: o token diz que ele ainda precisa trocar a senha
    const pendingCookie = () => authCookie(1, "agent", true);

    it("bloqueia as rotas protegidas com 403", async () => {
        const res = await request(app).get("/api/users/me").set("Cookie", pendingCookie());

        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: "Você deve trocar sua senha antes de continuar." });
        expect(getUserById).not.toHaveBeenCalled();
    });

    it("bloqueia também o admin, antes da checagem de permissão", async () => {
        const res = await request(app).get("/api/users").set("Cookie", authCookie(10, "admin", true));

        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: "Você deve trocar sua senha antes de continuar." });
        expect(getAllUsers).not.toHaveBeenCalled();
    });

    it("deixa o logout funcionar", async () => {
        const res = await request(app).post("/api/auth/logout").set("Cookie", pendingCookie());

        expect(res.status).toBe(204);
    });
});

describe("PATCH /api/users/me/password", () => {
    const body = {
        currentPassword: "senha-temporaria",
        password: "minha-senha-nova",
        confirmPassword: "minha-senha-nova",
    };

    const pendingCookie = () => authCookie(1, "agent", true);

    it("responde 401 sem o cookie de autenticação", async () => {
        const res = await request(app).patch("/api/users/me/password").send(body);

        expect(res.status).toBe(401);
        expect(updateUserPassword).not.toHaveBeenCalled();
    });

    it("troca a senha mesmo com a troca pendente e emite um cookie liberado", async () => {
        vi.mocked(getUserWithPasswordById).mockResolvedValue(userWithPassword);

        const res = await request(app).patch("/api/users/me/password").set("Cookie", pendingCookie()).send(body);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ msg: "Senha atualizada com sucesso." });

        // Grava um hash, nunca a senha nova em texto
        expect(updateUserPassword).toHaveBeenCalledWith({ hashedPassword: expect.any(String), userId: 1 });
        const { hashedPassword } = vi.mocked(updateUserPassword).mock.calls[0]![0];
        expect(hashedPassword).not.toBe("minha-senha-nova");

        // O cookie novo já não exige a troca
        expect(tokenFromSetCookie(res.headers["set-cookie"])).toMatchObject({ id: 1, mustChangePassword: false });
    });

    it("com o cookie novo, as rotas protegidas voltam a responder", async () => {
        vi.mocked(getUserWithPasswordById).mockResolvedValue(userWithPassword);
        vi.mocked(getUserById).mockResolvedValue(ana);

        const change = await request(app).patch("/api/users/me/password").set("Cookie", pendingCookie()).send(body);
        const newCookie = String(change.headers["set-cookie"]).split(";")[0]!;

        const res = await request(app).get("/api/users/me").set("Cookie", newCookie);

        expect(res.status).toBe(200);
    });

    it("responde 422 quando a senha atual está errada, sem gravar nada", async () => {
        vi.mocked(getUserWithPasswordById).mockResolvedValue(userWithPassword);

        const res = await request(app)
            .patch("/api/users/me/password")
            .set("Cookie", pendingCookie())
            .send({ ...body, currentPassword: "senha-errada" });

        // 422 e não 401: o usuário está autenticado, só errou um campo
        expect(res.status).toBe(422);
        expect(res.body).toEqual({ error: "A senha atual informada está incorreta." });
        expect(updateUserPassword).not.toHaveBeenCalled();
        expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("responde 422 quando a nova senha é igual à atual", async () => {
        const res = await request(app)
            .patch("/api/users/me/password")
            .set("Cookie", pendingCookie())
            .send({ currentPassword: "senha-temporaria", password: "senha-temporaria", confirmPassword: "senha-temporaria" });

        expect(res.status).toBe(422);
        expect(getUserWithPasswordById).not.toHaveBeenCalled();
        expect(updateUserPassword).not.toHaveBeenCalled();
    });

    it("responde 422 quando a nova senha tem menos de 6 caracteres", async () => {
        const res = await request(app)
            .patch("/api/users/me/password")
            .set("Cookie", pendingCookie())
            .send({ currentPassword: "senha-temporaria", password: "123", confirmPassword: "123" });

        expect(res.status).toBe(422);
        expect(res.body.details).toContain("A senha deve ter no mínimo 6 caracteres.");
        expect(getUserWithPasswordById).not.toHaveBeenCalled();
    });

    it("responde 422 quando a confirmação não confere", async () => {
        const res = await request(app)
            .patch("/api/users/me/password")
            .set("Cookie", pendingCookie())
            .send({ ...body, confirmPassword: "outra-senha" });

        expect(res.status).toBe(422);
        expect(res.body.details).toContain("As senhas estão diferentes.");
        expect(getUserWithPasswordById).not.toHaveBeenCalled();
    });

    it("responde 422 com os detalhes quando o body vem vazio", async () => {
        const res = await request(app).patch("/api/users/me/password").set("Cookie", pendingCookie()).send({});

        expect(res.status).toBe(422);
        expect(res.body.details).toEqual(
            expect.arrayContaining(["Insira a senha atual.", "Insira a nova senha.", "Confirme a nova senha."])
        );
    });
});
