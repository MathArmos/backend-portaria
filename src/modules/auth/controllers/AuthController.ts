import { Request, Response } from 'express';
import { loginSchema, operatorLoginSchema } from './schemas/AuthSchema';
import AuthService from '../services/AuthService';
import { LoginDTO, OperatorLoginDTO } from '../models/Auth';

class AuthController {

    constructor(private service: AuthService) { }

    login = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await loginSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as LoginDTO;
            const result = await this.service.login(data);

            return res.status(200).json(result);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Invalid credentials') {
                return res.status(401).json({ message: err.message });
            }

            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    loginOperator = async (req: Request, res: Response): Promise<Response> => {
        try {

            const data = await operatorLoginSchema.validate(req.body, { abortEarly: false, stripUnknown: true }) as OperatorLoginDTO;
            const result = await this.service.loginOperator(data);

            return res.status(200).json(result);

        } catch (err: any) {

            if (err.name === 'ValidationError') {
                return res.status(400).json({ message: err.message });
            }

            if (err.message === 'Invalid credentials') {
                return res.status(401).json({ message: err.message });
            }

            return res.status(500).json({ message: 'Internal server error' });
        }
    };
}

export default AuthController;
