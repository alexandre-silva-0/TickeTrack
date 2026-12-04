import jwt from "jsonwebtoken";
import {Role} from "../models/User.js";
import {sessionDurationInSeconds} from "./cookie.js";

const secret = process.env.JWT_SECRET

if (!secret) {
    throw new Error("A variável de ambiente JWT_SECRET não está definida")
}

export const generateToken = (userId: number, role: Role, mustChangePassword: boolean): string => {
    return jwt.sign({id: userId, role, mustChangePassword}, secret, {
        expiresIn: sessionDurationInSeconds
    })
}

export const verifyToken = (token: string) => {
    return jwt.verify(token, secret) as { id: number, role: Role, mustChangePassword: boolean }
}