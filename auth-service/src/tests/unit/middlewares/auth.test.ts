import {describe, it, expect, vi} from "vitest";
import type {NextFunction, Response} from "express";

import {checkToken, checkAuthorization, checkChangePassword} from "../../../middlewares/auth.js";
import {generateToken} from "../../../utils/jwt.js";
import type {IAuthRequest} from "../../../dtos/auth.dto.js";

// Middlewares são funções (req, res, next): basta montar objetos falsos e chamar direto.
// Estes middlewares não usam o res, então um objeto vazio serve.
const res = {} as Response;

function makeRequest(data: Partial<IAuthRequest> = {}) {
    return {cookies: {}, ...data} as IAuthRequest;
}

describe("checkToken", () => {
    it("lança 401 quando não há cookie de autenticação", () => {
        const req = makeRequest();
        const next = vi.fn();

        // função síncrona que lança: o expect recebe uma função (() =>), não o resultado
        expect(() => checkToken(req, res, next as NextFunction)).toThrow(
            expect.objectContaining({statusCode: 401, message: "Você não está autenticado. Faça login para continuar."})
        );
        expect(next).not.toHaveBeenCalled();
    });

    it("lança 401 quando o token é inválido", () => {
        const req = makeRequest({cookies: {token: "token-adulterado"}});
        const next = vi.fn();

        expect(() => checkToken(req, res, next as NextFunction)).toThrow(
            expect.objectContaining({statusCode: 401, message: "Sessão inválida ou expirada. Faça login novamente."})
        );
        expect(next).not.toHaveBeenCalled();
    });

    it("preenche req.user com o conteúdo do token e chama o next quando o token é válido", () => {
        const req = makeRequest({cookies: {token: generateToken(7, "agent", true)}});
        const next = vi.fn();

        checkToken(req, res, next as NextFunction);

        expect(req.user).toMatchObject({id: 7, role: "agent", mustChangePassword: true});
        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith(); // sem argumento: next(erro) significaria falha
    });
});

describe("checkAuthorization", () => {
    it("lança 401 quando não há usuário na requisição", () => {
        // Nenhuma rota chega aqui sem passar pelo checkToken, mas o middleware não deve depender disso
        const next = vi.fn();

        expect(() => checkAuthorization(makeRequest(), res, next as NextFunction)).toThrow(
            expect.objectContaining({statusCode: 401})
        );
        expect(next).not.toHaveBeenCalled();
    });

    it.each(["customer", "agent", "supervisor"] as const)("lança 403 para o papel %s", (role) => {
        const next = vi.fn();
        const req = makeRequest({user: {id: 1, role, mustChangePassword: false}});

        expect(() => checkAuthorization(req, res, next as NextFunction)).toThrow(
            expect.objectContaining({statusCode: 403, message: "Você não tem permissão para concluir esta ação."})
        );
        expect(next).not.toHaveBeenCalled();
    });

    it("chama o next para o admin", () => {
        const next = vi.fn();

        checkAuthorization(makeRequest({user: {id: 1, role: "admin", mustChangePassword: false}}), res, next as NextFunction);

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith();
    });
});

describe("checkChangePassword", () => {
    it("lança 401 quando não há usuário na requisição", () => {
        const next = vi.fn();

        expect(() => checkChangePassword(makeRequest(), res, next as NextFunction)).toThrow(
            expect.objectContaining({statusCode: 401})
        );
        expect(next).not.toHaveBeenCalled();
    });

    it("lança 403 quando o usuário ainda precisa trocar a senha", () => {
        const next = vi.fn();
        const req = makeRequest({user: {id: 1, role: "agent", mustChangePassword: true}});

        expect(() => checkChangePassword(req, res, next as NextFunction)).toThrow(
            expect.objectContaining({statusCode: 403, message: "Você deve trocar sua senha antes de continuar."})
        );
        expect(next).not.toHaveBeenCalled();
    });

    it("chama o next quando a troca de senha não é obrigatória", () => {
        const next = vi.fn();

        checkChangePassword(makeRequest({user: {id: 1, role: "agent", mustChangePassword: false}}), res, next as NextFunction);

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith();
    });
});
