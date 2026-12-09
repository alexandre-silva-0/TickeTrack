import {genSaltSync, hash, compare} from "bcrypt-ts";

export const createHashedPassword = (rawPassword: string) => {
    return hash(rawPassword, 10)
}

export const checkPassword = (uncheckedPassword: string, password: string) => {
    return compare(uncheckedPassword, password)
}