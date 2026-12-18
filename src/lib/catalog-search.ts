import { directionName, programs, type ProgramSummary } from './catalog';

const stopWords = new Set(['в', 'во', 'для', 'и', 'к', 'на', 'по', 'с', 'со']);

function normalize(text: string) {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const qualification = /(?<!\S)повышени(?:е|я|ю|и|ем) квалификаци(?:я|и|ю|ей)(?!\S)/;
const retraining = /(?<!\S)(?:профессиональн(?:ая|ую|ой) )?переподготовк(?:а|и|у|е|ой)(?!\S)/;

export function queryProgramType(query: string) {
  const text = normalize(query);
  if (qualification.test(text) && !retraining.test(text)) return 'pk';
  if (retraining.test(text) && !qualification.test(text)) return 'pp';
  return 'all';
}

function terms(text: string) {
  const words = text
    .replace(/(?<!\S)детск(?:ий|ого|ому|ом|им|ие|их|ими) сад(?:а|у|е|ом|ы|ов|ам|ах|ами)?(?!\S)/g, 'доу')
    .split(' ');
  return words.filter(word => word && !stopWords.has(word)).map(word => {
    if (/^(?:доу|дошкольн\p{L}*|детсад\p{L}*)$/u.test(word)) return 'дошкольн';
    if (/^(?:учител(?:ь|я|ю|ем|е|и|ей|ям|ями|ях)|преподавани[еяюий]|преподавател(?:ь|я|ю|ем|е|и|ей|ям|ями|ях))$/.test(word)) return 'учитель';
    if (/^воспитател(?:ь|я|ю|ем|е|и|ей|ям|ями|ях)$/.test(word)) return 'воспитатель';
    // Сохраняем основу длиной хотя бы четыре буквы и короткие обозначения (ОГЭ, ФГОС).
    return word.replace(/^([а-я]{4,}?)(?:ами|ями|ого|его|ому|ему|ыми|ими|ах|ях|ов|ев|ом|ам|ям|ая|яя|ое|ее|ый|ий|ой|ые|ие|ых|их|ую|юю|ей|а|я|у|ю|ы|и|е|о)$/, '$1');
  });
}

function indexProgram(program: ProgramSummary) {
  const title = normalize(program.title);
  const names = [title, ...(program.aliases || []).map(normalize)];
  const body = normalize(program.description);
  const titleTerms = terms(title);
  return {
    program, names, body, titleTerms: new Set(titleTerms), titlePhrase: titleTerms.join(' '),
    allTerms: new Set([...names.flatMap(terms), ...terms(body), ...terms(normalize(directionName(program.direction)))])
  };
}

let index: ReturnType<typeof indexProgram>[] | undefined;

export function searchPrograms(query: string, type: string, direction: string) {
  const inScope = (p: ProgramSummary) =>
    (type === 'all' || p.type === type) && (direction === 'all' || p.direction === direction);
  const phrase = normalize(query);
  if (!query.trim()) return programs.filter(inScope);
  if (!phrase) return [];

  // Вид обучения может прийти из строки поиска, в том числе с главной страницы.
  const needsQualification = qualification.test(phrase);
  const needsRetraining = retraining.test(phrase);
  const topic = phrase.replace(qualification, ' ').replace(retraining, ' ').trim().replace(/ +/g, ' ');
  const wanted = [...new Set(terms(topic))];
  index ??= programs.map(indexProgram);

  const matches = [];
  for (const entry of index) {
    const { program, names, body, allTerms, titleTerms, titlePhrase } = entry;
    if (!inScope(program) || (needsQualification && program.type !== 'pk') || (needsRetraining && program.type !== 'pp')) continue;
    if (!topic) {
      matches.push({ program, score: 0 });
      continue;
    }
    const inName = names.some(name => name.includes(topic));
    if (!inName && !body.includes(topic) && !(wanted.length && wanted.every(word => allTerms.has(word)))) continue;
    let score = wanted.filter(word => titleTerms.has(word)).length;
    if (inName) score += 5;
    if (names.includes(topic) || titlePhrase === wanted.join(' ')) score += 10;
    matches.push({ program, score });
  }
  // При равенстве сохраняется исходный порядок каталога.
  return matches.sort((a, b) => b.score - a.score).map(match => match.program);
}
