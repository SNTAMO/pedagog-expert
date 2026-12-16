/**
 * Библиотека блоков коммерческой страницы.
 *
 * Порядок в этом списке — порядок вопросов клиента из
 * `knowledge/sayt/templates/block-prompts.md`: «это про мой случай?» →
 * «мне подойдёт?» → «что со мной будет?» → «сколько стоит?» → «кто делает?» →
 * «а если сомневаюсь?» → «чем вы лучше?» → остаточные вопросы → действие →
 * «полезные материалы» → «где вы». Собирая страницу, берут нужные блоки в этом
 * порядке, а не все подряд.
 *
 * Это React-порт эталона `knowledge/templates/commercial/commercial.template.html`.
 * Что в нём ломается тихо при переносе — таблица в
 * `knowledge/templates/commercial/README.md`, читать до правок блоков.
 *
 * Блоки доступны внутри .mdx через карту компонентов в src/components/MdxBody.tsx.
 * Свой компонент пишут только тогда, когда подходящего блока здесь нет.
 */
export { default as Hero } from './Hero';
export { default as Cases } from './Cases';
export { default as Steps } from './Steps';
export { default as PriceTable } from './PriceTable';
export { default as Proof } from './Proof';
export { default as Team } from './Team';
export { default as Reviews } from './Reviews';
export { default as Compare } from './Compare';
export { default as Faq } from './Faq';
export { default as Materials } from './Materials';
export { default as LeadForm } from './LeadForm';
export { default as Contacts } from './Contacts';
export { default as StickyCta } from './StickyCta';
