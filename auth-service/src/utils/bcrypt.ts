import {genSaltSync, hash, compare} from "bcrypt-ts";

export const createHashedPassword = (rawPassword: string) => {
    const salt = genSaltSync(10)
    return hash(rawPassword, salt)
}

export const checkPassword = (uncheckedPassword: string, password: string) => {
    return compare(uncheckedPassword, password)
}