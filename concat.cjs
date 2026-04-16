const fs = require('fs');
const part1 = fs.readFileSync('index_part1.txt', 'utf8');
const part2 = fs.readFileSync('index_part2.txt', 'utf8');
const part3 = fs.readFileSync('index_part3.txt', 'utf8');
const part4 = fs.readFileSync('index_part4.txt', 'utf8');
const part5 = fs.readFileSync('index_part5.txt', 'utf8');

fs.writeFileSync('index.html', part1 + part2 + part3 + part4 + part5);
console.log('Successfully concatenated index.html');
