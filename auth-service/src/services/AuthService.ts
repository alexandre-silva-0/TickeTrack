//helpers
import {checkPassword} from "../utils/bcrypt.js"
import {generateToken} from "../utils/jwt.js"

//repositories
import {getUserByEmail} from "../repositories/UserRepository.js"

//mappers
import {toPublicUser} from "../mappers/userMapper.js";

export async function authenticate(email: string, password: string) {
    const user = await getUserByEmail(email)
    if (!user) return null

    const isValidPassword = await checkPassword(password, user.hashedPassword)
    if (!isValidPassword) return null

    const token = generateToken(user.id, user.role, user.mustChangePassword)

    return {user: {...toPublicUser(user), mustChangePassword: user.mustChangePassword}, token}
}

