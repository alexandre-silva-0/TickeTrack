import {Router} from "express";

//From controller
import {
    createUserByAdmin,
    login,
    currentuser,
    allUsers,
    changeRole,
    syncAllUsers,
    logout,
    changeUserPassword
} from "../controllers/UserController.js";

//helpers
import {createUserValidation, userLoginValidation} from "../validators/auth-validations.js";
import validate from "../middlewares/validate.js";
import {checkToken, checkAuthorization, checkChangePassword} from "../middlewares/auth.js";
import {changeRoleValidation, changePasswordValidation} from "../validators/user-validations.js";

const router = Router()

router.post('/api/auth/login', userLoginValidation, validate, login)
router.post('/api/auth/logout', logout)
router.get('/api/users/me', checkToken, checkChangePassword, currentuser)
router.get('/api/users', checkToken, checkChangePassword, checkAuthorization, allUsers)
router.post('/api/users', checkToken, checkChangePassword, checkAuthorization, createUserValidation, validate, createUserByAdmin)
router.patch('/api/users/:id/role', checkToken, checkChangePassword, checkAuthorization, changeRoleValidation, validate, changeRole)
router.patch('/api/users/me/password', checkToken, changePasswordValidation, validate, changeUserPassword)
router.post('/api/users/sync', checkToken, checkChangePassword, checkAuthorization, syncAllUsers)

export default router