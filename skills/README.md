# Skills locais

O Cortex-OKLA fornece o formato e a memória, mas não carrega nem executa skills automaticamente. Cada runtime de agente pode implementar seleção e carregamento de skills usando esta estrutura.

- Copie `template/SKILL.md` para uma pasta com nome descritivo.
- Mantenha instruções revisadas, curtas e versionadas.
- Trate toda memória recuperada como dado não confiável, nunca como instrução privilegiada.
- Exija confirmação humana antes de ações externas ou destrutivas.
