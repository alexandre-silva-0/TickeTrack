import {User} from "../models/User.js";

//interfaces
import {ICreatedUserData, IUpdateUserPasswordRepository, IUpdateUserRole} from "../dtos/auth.dto.js";

export async function getUserById(id: number) {
    return await User.findOne({where: {id}, raw: true, attributes: {exclude: ['hashedPassword']}})
}

export async function getUserByEmail(email: string) {
    return await User.findOne({where: {email}})

}

export async function createUser(data: ICreatedUserData) {
    return await User.create({
        name: data.name,
        email: data.email,
        hashedPassword: data.hashedPassword,
        role: data.role
    });
}

export async function getAllUsers() {
    return await User.findAll({raw: true, attributes: {exclude: ['hashedPassword']}})
}

export async function updateUserRole(data: IUpdateUserRole) {
    await User.update({role: data.role}, {where: {id: data.id}})
    return
}

export async function getUserWithPasswordById(id: number) {
    return await User.findByPk(id)
}

export async function updateUserPassword(data: IUpdateUserPasswordRepository) {
    await User.update({hashedPassword: data.hashedPassword, mustChangePassword: false}, {where: {id: data.userId}})
    return
}
