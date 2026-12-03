import jwt from "jsonwebtoken";
import {Role} from "../models/User.js";
import {sessionDurationInSeconds} from "./cookie.js";

export const generateToken = (userId: number, role: Role): string => {
    const secret = process.env.JWT_SECRET

    if (!secret) {
        throw new Error("A variável de ambiente JWT_SECRET não está definida")
    }

    return jwt.sign({id: userId, role}, secret, {
        expiresIn: sessionDurationInSeconds
    })
}
