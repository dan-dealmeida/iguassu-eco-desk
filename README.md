# 🌿 Iguassu Eco Hostel — Painel da Recepção

Sistema web de gestão operacional desenvolvido para a central da recepção do **Iguassu Eco Hostel**, unificando controle diário de quartos, checklist de saídas e chegadas, mural de recados, agenda de transfers, mapa 3D interativo e fechamento de caixa em tempo real.

![Status](https://img.shields.io/badge/Status-Em%20Produ%C3%A7%C3%A3o-059669?style=for-the-badge)
![Sincronização](https://img.shields.io/badge/Sincroniza%C3%A7%C3%A3o-Tempo%20Real-0d9488?style=for-the-badge)
![Mapa 3D](https://img.shields.io/badge/Mapa-3D%20Interativo-047857?style=for-the-badge)

---

## 🎬 Demonstração

> Assista ao tour completo pelas 6 áreas do painel (em modo demonstração):

<video src="docs/iguassu_eco_hostel_demo.mp4" controls width="100%"></video>

*(Caso o player inline não apareça no seu navegador, acesse o arquivo diretamente em [docs/iguassu_eco_hostel_demo.mp4](docs/iguassu_eco_hostel_demo.mp4).)*

---

## ✨ Funcionalidades

### 🛏️ 1. Gestão de Quartos (Grade & Tabela Compacta)
- Controle completo das **25 acomodações** do hostel (quartos individuais/compartilhados, **Casinha da Vovó**, Loft, Containers e Chalés).
- **Indicadores em tempo real** no topo do painel:
  - `Limpeza` · `Toalhas` · `Chegadas (pax)` · `Revisão` · `Hóspedes` · `Bloqueados`
- Status rápidos por unidade: *Hóspede na casa (Stay-over)*, *Apenas Checkout*, *Checkout + Check-in (Rotatividade)*, *Vago → Check-in hoje*, *Vago / Livre* e *Bloqueado*.
- Alternância instantânea entre **visualização em grade** e **tabela compacta**.
- Ferramentas de agilidade operacional: **Copiar dia anterior** e **Gerar PDF da Limpeza**.

### ✅ 2. Checklist de Saídas & Chegadas
- Acompanhamento sincronizado de todos os checkouts e check-ins previstos para a data selecionada.
- Barras de progresso individuais para **Saídas** e **Chegadas** (com contagem de hóspedes/pax).
- Filtros rápidos (`Todos`, `Pendentes`, `Concluídos`) e campo de notas por quarto (horário, devolução de chave, consumo, previsão de chegada).

### 📝 3. Mural de Notas da Recepção
- Comunicação rápida entre turnos com suporte a **Nota Simples** e **Nota com Check**.
- Fixação de avisos importantes no topo (`Fixada`), categorização visual por cores e identificação do autor.

### 🚐 4. Agenda & Pedidos de Transfer
- **Schedule de Transfers do Dia** com horário, quantidade de passageiros, trajeto, vendedor e totalizador financeiro.
- **Calendário Mensal Interativo** para navegar rapidamente por todos os agendamentos do mês.
- **Novo Pedido de Transfer** com suporte a paradas intermediárias, número do voo, ida/volta e geração de texto formatado pronto para envio no **WhatsApp**.

### 🗺️ 5. Mapa 3D Interativo
- Planta completa do **Iguassu Eco Hostel** (*Recepção, Piscina, Café, Burger, Lavanderia, Área de Motorhome, Cozinha, Quartos, Containers e Chalés*) com ocupação refletida ao vivo por cores.
- Três modos de visualização: **3D Isométrico** (com rotação livre por arraste), **Frontal 3D** e **Planta 2D**.
- Controles de zoom e modo **Destacar com pessoas** para localizar quartos ocupados instantaneamente.

### 💰 6. Fechamento de Caixa
- Conferência diária com atualização automática dos totais enquanto os valores são digitados.
- Separação clara entre **Entradas por Forma de Pagamento** (`Dinheiro`, `Débito`, `Crédito`, `Pix/Outro`) e **Contas / Fundo de Caixa** (`Conta Hóspede`, `Conta de Funcionário`, `Fundo de Caixa`).
- Resumo pronto para cópia rápida e **Geração de PDF para Impressão**.

### 🔒 7. Acesso Protegido
- Tela de autenticação dedicada à equipe da recepção, com opção de manter o computador conectado e botão de bloqueio rápido no cabeçalho.

---

## 🚀 Como executar localmente

```bash
# 1. Clone o repositório
git clone https://github.com/dan-dealmeida/iguassu-eco-hostel.git
cd iguassu-eco-hostel

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente (.env.local)
# (credenciais do banco / senha da recepção)

# 4. Inicie o servidor de desenvolvimento
npm run dev
```

---

## 📄 Licença

Uso interno — **Iguassu Eco Hostel**.
