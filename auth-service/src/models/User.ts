import {
    Table,
    Column,
    Model,
    DataType,
    AllowNull,
    Unique,
    PrimaryKey,
    AutoIncrement,
    IsEmail, Default
} from 'sequelize-typescript'

export const ROLES = ['agent', 'customer', 'supervisor', 'admin'] as const
export type Role = typeof ROLES[number]

@Table({
    tableName: 'user',
    timestamps: true
})
export class User extends Model {

    @PrimaryKey
    @AutoIncrement
    @Column(DataType.INTEGER)
    declare id: number;

    @AllowNull(false)
    @Unique
    @IsEmail
    @Column(DataType.STRING)
    declare email: string

    @AllowNull(false)
    @Column(DataType.STRING)
    declare name: string;

    @AllowNull(false)
    @Column(DataType.ENUM(...ROLES))
    declare role: Role

    @AllowNull(false)
    @Column(DataType.STRING)
    declare hashedPassword: string

    @AllowNull(false)
    @Default(true)
    @Column(DataType.BOOLEAN)
    declare mustChangePassword: boolean
}