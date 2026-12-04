import { generateToken, verifyToken } from "../../utils/jwt.js";
import { AUTH_COOKIE_NAME } from "../../utils/cookie.js";
import type { Role } from "../../models/User.js";

// Monta o cabeçalho Cookie de um usuário logado, com um JWT válido de verdade.
// mustChangePassword = true simula um usuário que ainda precisa trocar a senha.
export function authCookie(id: number, role: Role, mustChangePassword = false) {
    return `${AUTH_COOKIE_NAME}=${generateToken(id, role, mustChangePassword)}`;
}

// Lê o token do cabeçalho Set-Cookie de uma resposta e devolve o conteúdo dele já verificado
export function tokenFromSetCookie(setCookie: unknown) {
    const cookie = String(setCookie);
    const token = (cookie.split(";")[0] ?? "").slice(`${AUTH_COOKIE_NAME}=`.length);
    return verifyToken(token);
}
