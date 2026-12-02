/* eslint-disable */
const fs = require('fs');

const path = 'D:/contentforge/lib/i18n/dictionaries.ts';
let content = fs.readFileSync(path, 'utf8');

// I will extract the legal block from Type, EN, and AR.
// Since it's quite complex, maybe it's better to just write the new legal block.
