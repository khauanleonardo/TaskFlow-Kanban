import { test, expect } from '@playwright/test';

// Entra no TaskFlow com o usuário de teste do e2e/.env
async function fazerLogin(page) {
  await page.goto('/login');
  await page.getByPlaceholder('Email').fill(process.env.E2E_EMAIL);
  await page.getByPlaceholder('Senha').fill(process.env.E2E_SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'A Fazer' })).toBeVisible({ timeout: 15000 });
}

// Acha uma coluna do Kanban pelo título dela
function coluna(page, titulo) {
  return page.locator('.kanban-coluna').filter({
    has: page.getByRole('heading', { name: titulo }),
  });
}

test.describe('Exercícios do Dia 9', () => {
  // 1. CT-02 (Slide 33)
  test('1. CT-02: salvar sem texto mostra erro e mantém modal aberto', async ({ page }) => {
    await fazerLogin(page);
    await page.getByTitle('Nova tarefa em A Fazer').click();
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText(/obrigat|preencha|inválid/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeVisible();
  });

  // 2. Logout (Slide 33)
  test('2. Fazer login e clicar em Sair volta para /login', async ({ page }) => {
    await fazerLogin(page);
    await page.getByRole('button', { name: /sair/i }).click();
    await expect(page).toHaveURL('/login');
  });

  // 3. Desafio (Slide 33)
  test('3. Desafio: ciclo completo com avanço e retorno de coluna', async ({ page }) => {
    const nome = `Desafio E2E ${Date.now()}`;
    await fazerLogin(page);

    // Criar na coluna A Fazer
    await page.getByTitle('Nova tarefa em A Fazer').click();
    await page.getByLabel('Tarefa').fill(nome);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(coluna(page, 'A Fazer').getByText(nome)).toBeVisible({ timeout: 10000 });

    // Localizador do card conforme slides 29 e 33
    const card = page.getByRole('listitem').filter({ hasText: nome });

    // Mover para Em Andamento (seta →)
    await card.getByRole('button', { name: 'Mover para próxima coluna' }).click();
    await expect(coluna(page, 'Em Andamento').getByText(nome)).toBeVisible({ timeout: 10000 });

    // Voltar para A Fazer (seta ←)
    await card.getByRole('button', { name: 'Mover para coluna anterior' }).click();
    await expect(coluna(page, 'A Fazer').getByText(nome)).toBeVisible({ timeout: 10000 });

    // Excluir e conferir (botão X)
    await card.getByRole('button', { name: 'Excluir tarefa' }).click();
    // Dia 10: agora o TaskFlow pede confirmação antes de excluir
    await page.getByRole('button', { name: 'Sim, Excluir' }).click();
    await expect(page.getByText(nome)).toHaveCount(0);
  });
});
