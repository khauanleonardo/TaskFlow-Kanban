import { test, expect } from '@playwright/test';

// Entra no TaskFlow com o usuário de teste do e2e/.env
async function fazerLogin(page) {
  await page.goto('/login');
  await page.getByPlaceholder('Email').fill(process.env.E2E_EMAIL);
  await page.getByPlaceholder('Senha').fill(process.env.E2E_SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'A Fazer' })).toBeVisible();
}

// Acha uma coluna do Kanban pelo título dela
function coluna(page, titulo) {
  return page.locator('.kanban-coluna').filter({
    has: page.getByRole('heading', { name: titulo }),
  });
}

test('ciclo de vida de uma tarefa: criar, mover e excluir', async ({ page }) => {
  const nome = `Tarefa E2E ${Date.now()}`;
  await fazerLogin(page);

  // CT-01 · criar e conferir que ficou no banco (F5)
  await page.getByTitle('Nova tarefa em A Fazer').click();
  await page.getByLabel('Tarefa').fill(nome);
  // A prioridade agora é escolhida nos botões com a bolinha de cor
  await page.getByRole('radio', { name: 'Alta', exact: true }).check();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(coluna(page, 'A Fazer').getByText(nome)).toBeVisible();
  await page.reload();
  await expect(coluna(page, 'A Fazer').getByText(nome)).toBeVisible();

  // CT-03 · mover para Em Andamento
  const card = page.getByRole('listitem').filter({ hasText: nome });
  await card.getByRole('button', { name: 'Mover para próxima coluna' }).click();
  await expect(coluna(page, 'Em Andamento').getByText(nome)).toBeVisible();

  // CT-04 · excluir e conferir depois do F5
  await card.getByRole('button', { name: 'Excluir tarefa' }).click();
  // Dia 10: agora o TaskFlow pede confirmação antes de excluir
  await page.getByRole('button', { name: 'Sim, Excluir' }).click();
  await expect(page.getByText(nome)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(nome)).toHaveCount(0);
});
