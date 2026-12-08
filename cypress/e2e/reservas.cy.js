describe('Suíte de Testes E2E - Gestão de Reservas e Notebooks (Alocanote)', () => {
  let usuarios;

  before(() => {
    cy.fixture('usuarios').then((dados) => {
      usuarios = dados;
    });
  });

  beforeEach(() => {
    cy.intercept('POST', '**/auth/login').as('login');
    cy.intercept('GET', '**/notebooks').as('getNotebooks');
    cy.intercept('POST', '**/reservations').as('createReservation');
    cy.intercept('GET', '**/reservations').as('getMyReservations');
    cy.intercept('PATCH', '**/reservations/*/check-in').as('checkIn');
    cy.intercept('PATCH', '**/reservations/*/finish').as('finishReservation');
  });

  it('CT06: Bloqueio de acesso sem autenticação à área restrita', () => {
    // Limpa a sessão local e cookies para simular usuário não autenticado
    cy.clearLocalStorage();
    cy.clearCookies();

    cy.visit('/');

    // Garante que a tela de Login é exibida e o painel principal não está acessível
    cy.get('[data-cy="btn-entrar"]').should('be.visible');
    cy.get('[data-cy="input-email"]').first().should('be.visible');
    cy.get('[data-cy="painel-principal"]').should('not.exist');
  });

  it('CT07: Listagem de notebooks disponíveis para locação', () => {
    // Realiza login com o comando customizado e valida o painel principal
    cy.login(usuarios.usuarioValido.email, usuarios.usuarioValido.senha);

    // Navega para a tela de Notebooks a partir do painel principal
    cy.contains('Notebooks').click();

    // Valida a requisição GET /notebooks e a exibição dos cards de notebooks
    cy.wait('@getNotebooks', { requestTimeout: 60000, responseTimeout: 60000 })
      .its('response.statusCode')
      .should('eq', 200);
    cy.get('[data-cy="card-notebook"]').should('have.length.at.least', 1);
  });

  it('CT08: Realizar a reserva de um notebook disponível', () => {
    cy.login(usuarios.usuarioValido.email, usuarios.usuarioValido.senha);
    cy.contains('Notebooks').click();
    cy.wait('@getNotebooks', { requestTimeout: 60000, responseTimeout: 60000 });

    // Localiza um notebook disponível e clica no botão de reservar
    cy.get('[data-cy="card-notebook"]').filter(':contains("Reservar")').first().within(() => {
      cy.get('[data-cy="btn-reservar"]').click();
    });

    // Na tela NovaReserva, informa uma data futura única para evitar conflito de horário
    const diasExtras = 15 + Math.floor(Math.random() * 300);
    const dataFutura = new Date();
    dataFutura.setDate(dataFutura.getDate() + diasExtras);
    const dia = String(dataFutura.getDate()).padStart(2, '0');
    const mes = String(dataFutura.getMonth() + 1).padStart(2, '0');
    const ano = String(dataFutura.getFullYear());
    const dataFormatada = `${dia}/${mes}/${ano}`;

    cy.get('input[placeholder="DD/MM/AAAA"]').first().should('be.visible').clear().type(dataFormatada);
    cy.get('input[placeholder="DD/MM/AAAA"]').last().should('be.visible').clear().type(dataFormatada);

    // Preenche a finalidade do agendamento
    cy.get('textarea, input[placeholder*="Apresentação"]')
      .should('be.visible')
      .type('Uso em projeto de desenvolvimento e testes');

    // Confirma o agendamento através do botão data-cy="btn-reservar" na tela de NovaReserva
    cy.get('[data-cy="btn-reservar"]').last().click();

    // Valida que a requisição POST /reservations foi enviada com sucesso
    cy.wait('@createReservation', { requestTimeout: 60000, responseTimeout: 60000 })
      .its('response.statusCode')
      .should('be.oneOf', [200, 201]);
  });

  it('CT09: Realizar check-in de reserva em Minhas Reservas', () => {
    cy.login(usuarios.usuarioValido.email, usuarios.usuarioValido.senha);

    // Navega para a aba de Reservas através da interface
    cy.contains(/(gestão de reservas|minhas reservas|reservas)/i).click();
    cy.wait('@getMyReservations', { requestTimeout: 60000, responseTimeout: 60000 })
      .its('response.statusCode')
      .should('eq', 200);

    cy.get('[data-cy="minhas-reservas"]').should('be.visible');

    // Localiza a reserva com botão de check-in disponível e clica
    cy.get('[data-cy="btn-checkin"]').first().click();

    // Confirma a retirada no modal de check-in
    cy.contains('Confirmar Check-in').click({ force: true });

    // Valida a requisição PATCH /reservations/*/check-in e atualização do status
    cy.wait('@checkIn', { requestTimeout: 60000, responseTimeout: 60000 })
      .its('response.statusCode')
      .should('be.oneOf', [200, 204]);
    cy.wait('@getMyReservations', { requestTimeout: 60000, responseTimeout: 60000 });
    cy.get('[data-cy="status-reserva"]').first().scrollIntoView().should('be.visible');
  });

  it('CT10: Realizar devolução de notebook em Minhas Reservas', () => {
    cy.login(usuarios.usuarioValido.email, usuarios.usuarioValido.senha);

    // Navega para a aba de Reservas através da interface
    cy.contains(/(gestão de reservas|minhas reservas|reservas)/i).click();
    cy.wait('@getMyReservations', { requestTimeout: 60000, responseTimeout: 60000 })
      .its('response.statusCode')
      .should('eq', 200);

    cy.get('[data-cy="minhas-reservas"]').should('be.visible');

    // Clica no botão de devolução na reserva em andamento
    cy.get('[data-cy="btn-devolver"]').first().click();

    // Aguarda a confirmação de captura da foto no modal de devolução
    cy.contains(/foto capturada|pronta para envio/i, { timeout: 15000 }).should('be.visible');

    // Garante que o campo de endereço/local de devolução está preenchido
    cy.get('textarea, input').filter('[placeholder*="devolução"]').clear().type('Loja Central - Balcão Principal');

    // Confirma a devolução no modal de finalização
    cy.contains('Concluir Devolução').click({ force: true });

    // Valida a requisição PATCH /reservations/*/finish e atualização do status
    cy.wait('@finishReservation', { requestTimeout: 60000, responseTimeout: 60000 })
      .its('response.statusCode')
      .should('be.oneOf', [200, 204]);
    cy.wait('@getMyReservations', { requestTimeout: 60000, responseTimeout: 60000 });
    cy.get('[data-cy="status-reserva"]').first().scrollIntoView().should('be.visible');
  });
});
