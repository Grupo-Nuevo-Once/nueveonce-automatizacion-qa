import * as dotenv from 'dotenv';

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Falta la variable de entorno ${name}. Copia .env.example a .env y complétala.`,
    );
  }
  return value;
}

/** Configuración central leída de .env para todas las suites. */
export const ENV = {
  baseUrl: process.env.BASE_URL || 'https://signo.staging.nueveonce.com',
  username: required('QA_USERNAME'),
  password: required('QA_PASSWORD'),
};
