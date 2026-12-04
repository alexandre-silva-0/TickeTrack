//dependencies
import {body, param, ValidationChain} from "express-validator";
import {ROLES} from "../models/User.js";

export const changeRoleValidation: ValidationChain[] = [
    param('id')
        .notEmpty().withMessage("O id do usuário é obrigatório.")
        .isInt().withMessage("Insira um id válido.")
    ,
    body("role")
        .notEmpty().withMessage("O tipo de usuário é obrigatório.")
        .isIn(ROLES).withMessage('Tipo de usuário inválido, selecione um dos valores acima.')
]

export const changePasswordValidation: ValidationChain[] = [
    body("currentPassword")
        .notEmpty().withMessage('Insira a senha atual.'),
    body("password")
        .notEmpty().withMessage('Insira a nova senha.')
        .isLength({min: 6}).withMessage("A senha deve ter no mínimo 6 caracteres.")
        .custom((value, {req}) => value !== req.body.currentPassword).withMessage("A nova senha deve ser diferente da atual."),
    body("confirmPassword")
        .notEmpty().withMessage('Confirme a nova senha.')
        .custom((value, {req}) => {
            if (value !== req.body.password) {
                throw new Error("As senhas estão diferentes.")
            }

            return true
        })
    ,
]