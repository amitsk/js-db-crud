export interface UserProps {
  id: number;
  email: string;
  name: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserRecord {
  email: string;
  passwordHash: string;
  name: string;
  role: string;
}

export interface UpdateUserRecord {
  email?: string;
  name?: string;
  role?: string;
}

export class User {
  constructor(
    public readonly id: number,
    public readonly email: string,
    public readonly name: string,
    public readonly role: string,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  static create(props: UserProps): User {
    return new User(
      props.id,
      props.email,
      props.name,
      props.role,
      props.createdAt,
      props.updatedAt,
    );
  }
}
