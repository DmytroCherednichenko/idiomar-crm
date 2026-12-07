/**
 * Fictional content for the seed. Every person is invented and every email address uses
 * the reserved example.com domain, so no message can reach a real mailbox.
 */

export type TaughtLanguage = 'English' | 'Spanish';

export interface VocabularyEntry {
  term: string;
  translation: string;
  context: string | null;
  category: string;
}

export const FIRST_NAMES_LATAM = [
  'Martina',
  'Joaquín',
  'Valentina',
  'Tomás',
  'Camila',
  'Santiago',
  'Lucía',
  'Mateo',
  'Florencia',
  'Nicolás',
  'Agustina',
  'Facundo',
  'Julieta',
  'Ignacio',
  'Sofía',
  'Gonzalo',
  'Micaela',
  'Federico',
  'Rocío',
  'Bruno',
  'Paula',
  'Ezequiel',
  'Carolina',
  'Lautaro',
];
export const LAST_NAMES_LATAM = [
  'González',
  'Rodríguez',
  'Fernández',
  'López',
  'Martínez',
  'Pérez',
  'Gómez',
  'Díaz',
  'Sánchez',
  'Romero',
  'Sosa',
  'Álvarez',
  'Torres',
  'Ruiz',
  'Ramírez',
  'Benítez',
  'Acosta',
  'Medina',
  'Herrera',
  'Suárez',
  'Aguirre',
  'Giménez',
  'Molina',
  'Castro',
];
export const FIRST_NAMES_INTL = [
  'Emily',
  'James',
  'Hannah',
  'Lukas',
  'Sophie',
  'Daniel',
  'Yuki',
  'Olivia',
  'Liam',
  'Clara',
  'Noah',
  'Mia',
  'Felix',
  'Grace',
  'Oliver',
  'Emma',
  'Jonas',
  'Chloe',
];
export const LAST_NAMES_INTL = [
  'Smith',
  'Johnson',
  'Müller',
  'Brown',
  'Taylor',
  'Schneider',
  'Tanaka',
  'Wilson',
  'Martin',
  'Anderson',
  'Fischer',
  'Thompson',
  'Walker',
  'Weber',
  'Clarke',
  'Becker',
];

export const TIMEZONES_LATAM = [
  'America/Argentina/Buenos_Aires',
  'America/Argentina/Buenos_Aires',
  'America/Argentina/Cordoba',
  'America/Montevideo',
  'America/Santiago',
  'Europe/Madrid',
];
export const TIMEZONES_INTL = [
  'America/New_York',
  'America/Chicago',
  'Europe/London',
  'Europe/Berlin',
  'America/Sao_Paulo',
  'Asia/Tokyo',
  'Australia/Sydney',
];

export const LEARNING_GOALS: Record<TaughtLanguage, string[]> = {
  English: [
    'Prepare for job interviews with international companies.',
    'Pass the IELTS Academic exam with a band 7.',
    'Lead meetings in English with the team in the US.',
    'Travel through Europe without relying on translation apps.',
    'Read technical documentation and write clear emails.',
    'Help my kids with their school English homework.',
    'Gain confidence speaking at conferences.',
    'Improve pronunciation for client calls.',
  ],
  Spanish: [
    'Talk with my partner’s family in Buenos Aires.',
    'Get by in Spanish during a six-month stay in Argentina.',
    'Pass the DELE B2 exam.',
    'Understand Latin American films without subtitles.',
    'Work with Spanish-speaking customers in my company.',
    'Keep up the Spanish I learned at university.',
  ],
};

export const LESSON_SUMMARIES: Record<TaughtLanguage, string[]> = {
  English: [
    'Practised the present perfect with personal experiences; good progress with "for" and "since".',
    'Role-played a job interview. Worked on describing achievements with past simple.',
    'Reviewed phrasal verbs for meetings: bring up, follow up, put off.',
    'Listening practice with a podcast excerpt; discussed the main arguments.',
    'Worked on email structure and polite requests.',
    'Pronunciation: /θ/ and /ð/, minimal pairs, sentence stress.',
    'Conditionals: second and third, with examples from work situations.',
    'Small talk practice and follow-up questions.',
    'Reading comprehension of a news article; new vocabulary on the economy.',
    'Presentation rehearsal; feedback on signposting language.',
  ],
  Spanish: [
    'Pretérito perfecto vs. indefinido con anécdotas personales.',
    'Voseo rioplatense: presente y imperativo.',
    'Conversación sobre viajes; vocabulario de transporte.',
    'Subjuntivo para expresar deseos y recomendaciones.',
    'Comprensión auditiva con un fragmento de radio argentina.',
    'Pedir en un restaurante y resolver problemas en el hotel.',
    'Ser y estar con adjetivos que cambian de significado.',
    'Lectura de un cuento corto y debate sobre el final.',
  ],
};

export const HOMEWORK: Record<TaughtLanguage, { title: string; instructions: string }[]> = {
  English: [
    {
      title: 'Present perfect diary',
      instructions:
        'Write five sentences about things you have done this week, using "already", "yet" or "just".',
    },
    {
      title: 'Phrasal verbs gap fill',
      instructions:
        'Complete the worksheet shared in class and write one example of your own for each verb.',
    },
    {
      title: 'Follow-up email',
      instructions: 'Write a 120-word follow-up email to a client after a meeting.',
    },
    {
      title: 'Podcast summary',
      instructions: 'Listen to the episode we chose and summarise it in about 100 words.',
    },
    {
      title: 'Interview answers',
      instructions: 'Record yourself answering "Tell me about yourself" in under two minutes.',
    },
    {
      title: 'Conditionals practice',
      instructions:
        'Write three second-conditional and three third-conditional sentences about your job.',
    },
    {
      title: 'Article vocabulary',
      instructions: 'Find eight new words in the article and write a sentence with each.',
    },
  ],
  Spanish: [
    {
      title: 'Mi fin de semana',
      instructions:
        'Escribí un párrafo de 100 palabras sobre tu fin de semana usando el pretérito indefinido.',
    },
    { title: 'Voseo en acción', instructions: 'Transformá diez oraciones de "tú" a "vos".' },
    {
      title: 'Recomendaciones',
      instructions:
        'Escribí cinco recomendaciones para un turista en Buenos Aires usando el subjuntivo.',
    },
    {
      title: 'Audio de radio',
      instructions: 'Escuchá el fragmento y respondé las preguntas de comprensión.',
    },
    {
      title: 'Ser o estar',
      instructions: 'Completá la ficha con ser o estar y explicá tres casos difíciles.',
    },
  ],
};

export const HOMEWORK_FEEDBACK = [
  'Great work! Watch the word order in questions.',
  'Very clear. Review the irregular past forms we marked.',
  'Good effort; let’s go over the articles next class.',
  'Excellent vocabulary range. Minor spelling mistakes only.',
  'Nice structure. Try to use more linking words.',
];

export const HOMEWORK_SUBMISSIONS = [
  'Here is my homework. I found the last part difficult.',
  'Done! I attached my answers below.',
  'I wrote it twice, this is the second version.',
  'Sorry for the delay, here it is.',
];

export const CANCELLATION_REASONS = {
  student: [
    'I have a work meeting at that time.',
    'I’m sick, sorry!',
    'Travelling this week.',
    'Family emergency.',
    'Exam at university that day.',
  ],
  tutor: [
    'I have a medical appointment.',
    'Power outage in my area.',
    'Attending a teacher training course.',
  ],
};

export const PAYMENT_METHODS = ['PayPal', 'Wise', 'Bank transfer', 'Cash'];

// Students in Argentina learning English: terms in English, translations in Spanish.
const ENGLISH_VOCABULARY: VocabularyEntry[] = [
  ['bring up', 'mencionar (un tema)', 'She brought up the budget at the meeting.', 'Phrasal verbs'],
  ['follow up', 'hacer seguimiento', 'I will follow up with the client tomorrow.', 'Phrasal verbs'],
  ['put off', 'posponer', 'We put off the launch until March.', 'Phrasal verbs'],
  ['run out of', 'quedarse sin', 'We ran out of time.', 'Phrasal verbs'],
  ['look forward to', 'esperar con ganas', 'I look forward to hearing from you.', 'Phrasal verbs'],
  ['figure out', 'descifrar, resolver', 'I can’t figure out this error.', 'Phrasal verbs'],
  ['set up', 'organizar, configurar', 'Can you set up a call for Friday?', 'Phrasal verbs'],
  ['carry on', 'continuar', 'Carry on, I’m listening.', 'Phrasal verbs'],
  ['deadline', 'fecha límite', 'The deadline is next Monday.', 'Work'],
  ['stakeholder', 'parte interesada', 'We need to update the stakeholders.', 'Work'],
  ['agenda', 'orden del día', 'Let’s stick to the agenda.', 'Work'],
  ['raise', 'aumento de sueldo', 'She asked for a raise.', 'Work'],
  ['shift', 'turno', 'He works the night shift.', 'Work'],
  ['skills', 'habilidades', 'Communication skills are essential.', 'Work'],
  ['achievement', 'logro', 'Tell me about your biggest achievement.', 'Work'],
  ['negotiate', 'negociar', 'We negotiated a better price.', 'Work'],
  ['overtime', 'horas extra', 'I worked overtime all week.', 'Work'],
  ['outcome', 'resultado', 'The outcome of the meeting was positive.', 'Work'],
  ['boarding pass', 'tarjeta de embarque', 'Have your boarding pass ready.', 'Travel'],
  ['layover', 'escala', 'We have a four-hour layover in Madrid.', 'Travel'],
  ['luggage', 'equipaje', 'My luggage was lost.', 'Travel'],
  ['sightseeing', 'turismo, visitar lugares', 'We went sightseeing in Rome.', 'Travel'],
  ['round trip', 'ida y vuelta', 'A round trip ticket, please.', 'Travel'],
  ['check out', 'dejar el hotel', 'Check-out is at noon.', 'Travel'],
  ['itinerary', 'itinerario', 'I emailed you the itinerary.', 'Travel'],
  ['actually', 'en realidad', 'Actually, I prefer tea.', 'False friends'],
  ['eventually', 'finalmente', 'Eventually, we found the hotel.', 'False friends'],
  ['library', 'biblioteca', 'I study at the library.', 'False friends'],
  ['embarrassed', 'avergonzado', 'I was so embarrassed.', 'False friends'],
  ['sensible', 'sensato', 'That’s a sensible decision.', 'False friends'],
  ['assist', 'ayudar', 'Can I assist you?', 'False friends'],
  ['carpet', 'alfombra', 'The carpet is new.', 'False friends'],
  ['realize', 'darse cuenta', 'I didn’t realize it was late.', 'False friends'],
  ['though', 'aunque, sin embargo', 'It was cold, though sunny.', 'Grammar'],
  ['whereas', 'mientras que', 'He likes coffee, whereas I like tea.', 'Grammar'],
  ['unless', 'a menos que', 'Unless it rains, we’ll go.', 'Grammar'],
  ['meanwhile', 'mientras tanto', 'Meanwhile, the team kept working.', 'Grammar'],
  ['nevertheless', 'no obstante', 'It was hard; nevertheless, we finished.', 'Grammar'],
  ['thorough', 'minucioso', 'She did a thorough review.', 'Adjectives'],
  ['reliable', 'confiable', 'He is very reliable.', 'Adjectives'],
  ['straightforward', 'sencillo', 'The process is straightforward.', 'Adjectives'],
  ['awkward', 'incómodo', 'There was an awkward silence.', 'Adjectives'],
  ['eager', 'ansioso, entusiasmado', 'She is eager to start.', 'Adjectives'],
  ['worth', 'que vale la pena', 'The film is worth watching.', 'Adjectives'],
  ['grateful', 'agradecido', 'I’m grateful for your help.', 'Adjectives'],
  ['household', 'hogar', 'Household chores take time.', 'Everyday life'],
  ['groceries', 'compras del súper', 'I need to buy groceries.', 'Everyday life'],
  ['commute', 'viaje al trabajo', 'My commute takes an hour.', 'Everyday life'],
  ['neighbourhood', 'barrio', 'It’s a quiet neighbourhood.', 'Everyday life'],
  ['appointment', 'turno, cita', 'I have a dentist appointment.', 'Everyday life'],
  ['bill', 'factura, cuenta', 'Can we have the bill, please?', 'Everyday life'],
  ['refund', 'reembolso', 'I asked for a refund.', 'Everyday life'],
  [
    'to be on the same page',
    'estar de acuerdo',
    'Let’s make sure we’re on the same page.',
    'Idioms',
  ],
  ['a piece of cake', 'pan comido', 'The exam was a piece of cake.', 'Idioms'],
  ['to break the ice', 'romper el hielo', 'A joke helps to break the ice.', 'Idioms'],
  ['to call it a day', 'dar por terminado', 'Let’s call it a day.', 'Idioms'],
  ['under the weather', 'indispuesto', 'I’m feeling under the weather.', 'Idioms'],
  ['to hit the books', 'ponerse a estudiar', 'I have to hit the books tonight.', 'Idioms'],
].map(([term, translation, context, category]) => ({ term, translation, context, category }));

// Students abroad learning Spanish: terms in Spanish, translations in English.
const SPANISH_VOCABULARY: VocabularyEntry[] = [
  ['colectivo', 'city bus (Argentina)', 'Tomé el colectivo 152.', 'Rioplatense'],
  ['laburo', 'job, work (informal)', 'Tengo mucho laburo hoy.', 'Rioplatense'],
  ['che', 'hey (to get attention)', 'Che, ¿venís mañana?', 'Rioplatense'],
  ['boludo', 'dude (informal, careful!)', null, 'Rioplatense'],
  ['quilombo', 'mess, chaos', 'Esto es un quilombo.', 'Rioplatense'],
  ['birra', 'beer (informal)', 'Vamos a tomar una birra.', 'Rioplatense'],
  ['pibe', 'kid, young guy', 'El pibe juega al fútbol.', 'Rioplatense'],
  ['remera', 't-shirt', 'Me compré una remera.', 'Rioplatense'],
  ['facturas', 'pastries', 'Traje facturas para el mate.', 'Food'],
  ['medialuna', 'croissant', 'Un café con dos medialunas.', 'Food'],
  ['asado', 'barbecue', 'El domingo hacemos asado.', 'Food'],
  ['la cuenta', 'the bill', '¿Nos trae la cuenta, por favor?', 'Food'],
  ['propina', 'tip', 'Dejamos un diez por ciento de propina.', 'Food'],
  ['palta', 'avocado', 'Tostadas con palta.', 'Food'],
  ['frutilla', 'strawberry', 'Licuado de frutilla.', 'Food'],
  ['el boleto', 'the ticket', 'Compré el boleto online.', 'Travel'],
  ['la parada', 'the stop', '¿Dónde está la parada?', 'Travel'],
  ['el equipaje', 'the luggage', 'Perdieron mi equipaje.', 'Travel'],
  ['alojamiento', 'accommodation', 'Busco alojamiento barato.', 'Travel'],
  ['reservar', 'to book', 'Quiero reservar una mesa.', 'Travel'],
  ['acordarse de', 'to remember', 'No me acuerdo de su nombre.', 'Verbs'],
  ['darse cuenta', 'to realise', 'Me di cuenta tarde.', 'Verbs'],
  ['extrañar', 'to miss (someone)', 'Extraño a mi familia.', 'Verbs'],
  ['aprovechar', 'to make the most of', 'Aprovechá el día.', 'Verbs'],
  ['lograr', 'to achieve', 'Logré terminar el proyecto.', 'Verbs'],
  ['soler', 'to usually do', 'Suelo correr por la mañana.', 'Verbs'],
  ['quedar', 'to arrange to meet; to fit', '¿Quedamos a las cinco?', 'Verbs'],
  ['pedir', 'to ask for, to order', 'Pedí una pizza.', 'Verbs'],
  ['embarazada', 'pregnant (false friend)', 'Mi hermana está embarazada.', 'False friends'],
  ['éxito', 'success (false friend)', 'La obra fue un éxito.', 'False friends'],
  ['actualmente', 'currently (false friend)', 'Actualmente vivo en Córdoba.', 'False friends'],
  ['librería', 'bookshop (false friend)', 'Hay una librería en la esquina.', 'False friends'],
  ['sin embargo', 'however', 'Es caro; sin embargo, lo compré.', 'Connectors'],
  ['aunque', 'although', 'Aunque llueva, salimos.', 'Connectors'],
  ['por lo tanto', 'therefore', 'Llegué tarde, por lo tanto me perdí el inicio.', 'Connectors'],
  [
    'en cambio',
    'on the other hand',
    'Yo prefiero el mar; él, en cambio, la montaña.',
    'Connectors',
  ],
  ['ojalá', 'hopefully, I wish', 'Ojalá haga buen tiempo.', 'Expressions'],
  ['dale', 'OK, sure', 'Dale, nos vemos mañana.', 'Expressions'],
  ['no pasa nada', 'it’s no problem', 'Tranquilo, no pasa nada.', 'Expressions'],
  ['qué lindo', 'how nice', '¡Qué lindo día!', 'Expressions'],
  ['estar en las nubes', 'to daydream', 'Hoy estoy en las nubes.', 'Expressions'],
  [
    'costar un ojo de la cara',
    'to cost an arm and a leg',
    'El departamento cuesta un ojo de la cara.',
    'Expressions',
  ],
].map(
  ([term, translation, context, category]) =>
    ({ term, translation, context, category }) as VocabularyEntry,
);

export const VOCABULARY: Record<TaughtLanguage, VocabularyEntry[]> = {
  English: ENGLISH_VOCABULARY as VocabularyEntry[],
  Spanish: SPANISH_VOCABULARY,
};
