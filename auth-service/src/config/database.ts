import { Sequelize } from 'sequelize-typescript'

//models
import { User } from '../models/User.js'


const sequelize = new Sequelize({
    database: process.env.DB_NAME!,
    dialect: "mysql",
    username: process.env.DB_USER!,
    password: process.env.DB_PSSWD!,
    host: process.env.DB_HOST!,
    port: Number(process.env.DB_PORT),
    models: [User]
})

export default sequelize