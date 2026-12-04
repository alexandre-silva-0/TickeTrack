import {ICreateUserBody, IPasswordChange, IUpdateUserRole} from "../dtos/auth.dto.js"
import {AppError} from "../errors/AppError.js"
import {
    createUser,
    getUserByEmail,
    getUserById, getUserWithPasswordById,
    updateUserPassword,
    updateUserRole
} from "../repositories/UserRepository.js"
import {checkPassword, createHashedPassword} from "../utils/bcrypt.js"
import {publishMessage} from "../config/rabbitmq.js"
import {toPublicUser} from "../mappers/userMapper.js";

export async function createNewUser(data: ICreateUserBody) {
    const {name, email, password, role} = data

    const existingUser = await getUserByEmail(email)
    if (existingUser) {
        throw new AppError("E-mail já cadastrado.", 409)
    }

    const hashedPassword = await createHashedPassword(password)

    const createdUser = await createUser({
        name,
        email,
        hashedPassword,
        role
    })

    const publicUser = toPublicUser(createdUser)

    await publishMessage('user_created', publicUser)

    return {user: publicUser}
}

export async function updateRole(data: IUpdateUserRole, requesterId: number) {
    if (requesterId === data.id) throw new AppError("Usuário administrador não pode alterar o próprio papel.", 403)

    const user = await getUserById(Number(data.id))
    if (!user) {
        throw new AppError("Usuário não encontrado.", 404)
    }
    await updateUserRole({id: data.id, role: data.role})

    await publishMessage('user_role_updated', {id: data.id, role: data.role})

    return {user}
}

export async function changePassword(data: IPasswordChange, requesterId: number) {

    const user = await getUserWithPasswordById(requesterId)

    if (!user) throw new AppError("Você não está autenticado, tente novamente.", 401)

    const passwordValidation = await checkPassword(data.currentPassword, user!.hashedPassword)

    if (!passwordValidation) throw new AppError("A senha atual informada está incorreta.", 422)

    const hashedPassword = await createHashedPassword(data.password)

    await updateUserPassword({hashedPassword, userId: requesterId})
    return
}