import { Router } from 'express'
import { createAuthController } from '../controllers/AuthController'
import { ValidateBody } from '../middlewares'
import { LoginSchema } from '../middlewares/schemas'
import { IUserRepository } from '../repositories/IUserRepository'

export default function createAuthRoutes(users: IUserRepository) {
    const { login } = createAuthController(users)
    const authRoutes = Router()

    authRoutes.post('/login', ValidateBody(LoginSchema), login)

    return authRoutes
}
