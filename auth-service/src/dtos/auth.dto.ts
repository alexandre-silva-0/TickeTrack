import {Request} from "express";
import {Role} from '../models/User.js'

//Interface to create user route
export interface ICreateUserBody {
    name: string;
    email: string;
    password: string;
    role: Role
}

//Interface to create a user
export interface ICreatedUserData {
    name: string;
    email: string;
    hashedPassword: string;
    role: Role
}

//Interface to login route
export interface ILoginBody {
    email: string;
    password: string;
}

//Interface to check if the token is valid
export interface IAuthRequest extends Request {
    user?: {
        id: number,
        role: Role,
        mustChangePassword: boolean
    }
}

//interface to check users info
export interface IUpdateUserRole {
    id: number,
    role: Role,
}

//interface to check password change
export interface IPasswordChange {
    currentPassword: string,
    password: string,
    confirmPassword: string,
}

export interface IUpdateUserPasswordRepository {
    hashedPassword: string,
    userId: number
}