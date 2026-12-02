import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { CitasEspecialistasPage } from './support/pages/citas-especialistas.page';
import { ENV } from './support/env';

/**
 * Suite: Citas - Especialistas
 * Happy path de agendamiento de una cita médica a un paciente afiliado.
 *
 * Requiere que QA_USERNAME / QA_PASSWORD (en .env) sean una cuenta con acceso al
 * módulo de Especialistas (p. ej. el admin jcaballero@nueveonce.com).
 */

// Paciente de prueba: titular cubierto por plan (INTER · Plan TLM).
const PACIENTE = {
  numero: '7079765',
  nombre: 'AUTOPRUEBAS QA',
};

test.describe('Citas - Especialistas', () => {
  test('Agendar cita a paciente afiliado', async ({ page }) => {
    const login = new LoginPage(page);
    const citas = new CitasEspecialistasPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Buscar al paciente, elegir póliza y continuar', async () => {
      await citas.goto();
      await citas.buscarPaciente(PACIENTE.numero);
      await citas.seleccionarPaciente(PACIENTE.nombre);
      await citas.seleccionarPoliza('GRUPO NUEVE ONCE');
      await citas.continuarAHorario();
    });

    await test.step('Elegir especialidad y horario', async () => {
      await citas.seleccionarModalidad('Virtual');
      await citas.seleccionarPrimeraEspecialidad();
      await citas.seleccionarPrimerHorario();
    });

    await test.step('Confirmar y agendar la cita', async () => {
      await citas.confirmarCita();
      await citas.expectCitaAgendada();
    });
  });
});
