# Entrada suave em todo o portal

O efeito compartilhado js/ui/scroll-reveal.js é carregado por js/ui/head.js
e diretamente por `admin.html` e `admin-produtos.html`. Mantém os efeitos próprios de início,
remuneração, concursos e brasões. Nas demais páginas, registra blocos e cards
abaixo da dobra, inclusive os criados dinamicamente. Não esconde conteúdo sem
JavaScript, respeita movimento reduzido e impressão, revela elementos focados
por teclado e anima cada bloco uma única vez. Testado em produtos, direitos,
comparação e ações, além da preferência de movimento reduzido.
