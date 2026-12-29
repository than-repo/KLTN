import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { LoginDto } from 'src/features/auth/dtos/login.dto';
import { RegisterDto } from 'src/features/auth/dtos/register.dto';
import { CreateUserDto } from 'src/features/users/dtos/create-user.dto';

describe('Account request validation', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  });
  const credentials = {
    email: ' Learner@Example.com ',
    password: 'ExamplePassword1!',
  };
  const profile = {
    ...credentials,
    fullName: ' Example Learner ',
    phoneNumber: ' +84123456789 ',
  };
  const cases = [
    { metatype: LoginDto, body: credentials, fields: ['email'] },
    {
      metatype: RegisterDto,
      body: profile,
      fields: ['email', 'fullName', 'phoneNumber'],
    },
    {
      metatype: CreateUserDto,
      body: profile,
      fields: ['email', 'fullName', 'phoneNumber'],
    },
  ];

  describe.each(cases)('$metatype.name', ({ metatype, body, fields }) => {
    it.each(fields)(
      'returns a validation error for an array in %s',
      async (field) => {
        await expect(
          pipe.transform(
            { ...body, [field]: ['unexpected array'] },
            { type: 'body', metatype },
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('normalizes valid strings', async () => {
      const result: unknown = await pipe.transform(body, {
        type: 'body',
        metatype,
      });

      expect(result).toBeInstanceOf(metatype);
      expect(result).toMatchObject({
        email: 'learner@example.com',
        password: credentials.password,
        ...('fullName' in body && {
          fullName: 'Example Learner',
          phoneNumber: '+84123456789',
        }),
      });
    });
  });
});
