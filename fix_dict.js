/* eslint-disable */
const fs = require('fs');
const file = 'D:/contentforge/lib/i18n/dictionaries.ts';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/import .*/g, '');
content = "import { type LegalDictionary, legalEn, legalAr } from './legal';\n" + content;

content = content.replace(/legal: \{[\s\S]*?termsTitle: string;[\s\S]*?contactEntityText: string;\n  \};/, 'legal: LegalDictionary;');
content = content.replace(/legal: \{[\s\S]*?termsTitle: "Terms of Service",[\s\S]*?contactEntityText: "[^"]*",\n    \},/, 'legal: legalEn,');
content = content.replace(/legal: \{[\s\S]*?termsTitle: "شروط الخدمة",[\s\S]*?contactEntityText: "[^"]*",\n    \},/, 'legal: legalAr,');

fs.writeFileSync(file, content);
console.log('done');
