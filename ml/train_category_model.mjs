import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const csvPath = resolve(root, 'ml/category_training.csv');
const modelPath = resolve(root, 'artifacts/finai/src/data/category-model.json');

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') { row.push(field.trim()); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field.trim()); field = '';
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else field += char;
  }
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  if (quoted) throw new Error('The training CSV contains an unclosed quote.');
  const [headers, ...records] = rows;
  const descriptionIndex = headers.indexOf('description');
  const categoryIndex = headers.indexOf('category');
  if (descriptionIndex < 0 || categoryIndex < 0) throw new Error('Training CSV must have description and category columns.');
  return records.map((record) => ({ description: record[descriptionIndex], category: record[categoryIndex] }));
}

function tokenize(text) {
  return (text.toLocaleLowerCase('en').match(/[\p{L}\p{N}_]+/gu) || []).filter((token) => token.length >= 2);
}

function makeTerms(text) {
  const words = tokenize(text);
  return [...words, ...words.slice(1).map((word, index) => `${words[index]} ${word}`)];
}

function vectorize(text, vocabulary, idf) {
  const counts = new Map();
  for (const term of makeTerms(text)) {
    const index = vocabulary[term];
    if (index !== undefined) counts.set(index, (counts.get(index) || 0) + 1);
  }
  const vector = [...counts.entries()].map(([index, count]) => [index, count * idf[index]]);
  const norm = Math.sqrt(vector.reduce((sum, [, value]) => sum + value * value, 0));
  return norm ? vector.map(([index, value]) => [index, value / norm]) : [];
}

function softmax(scores) {
  const maximum = Math.max(...scores);
  const exponentials = scores.map((score) => Math.exp(score - maximum));
  const total = exponentials.reduce((sum, value) => sum + value, 0);
  return exponentials.map((value) => value / total);
}

function predict(model, description) {
  const vector = vectorize(description, model.vocabulary, model.idf);
  if (!vector.length) return { category: 'Other', confidence: 0 };
  const scores = model.classes.map((_, classIndex) => vector.reduce(
    (score, [featureIndex, value]) => score + model.weights[classIndex][featureIndex] * value,
    model.intercepts[classIndex],
  ));
  const probabilities = softmax(scores);
  const bestIndex = probabilities.indexOf(Math.max(...probabilities));
  const confidence = probabilities[bestIndex];
  return { category: confidence < 0.28 ? 'Other' : model.classes[bestIndex], confidence };
}

function train(examples, classes, vocabulary, idf, epochs = 5000) {
  const samples = examples.map((example) => ({
    label: classes.indexOf(example.category),
    vector: vectorize(example.description, vocabulary, idf),
  }));
  const weights = classes.map(() => Array(Object.keys(vocabulary).length).fill(0));
  const intercepts = classes.map(() => 0);
  const learningRate = 2;
  const regularization = 0.002;

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    const weightGradients = classes.map(() => Array(Object.keys(vocabulary).length).fill(0));
    const interceptGradients = classes.map(() => 0);
    for (const sample of samples) {
      const scores = classes.map((_, classIndex) => sample.vector.reduce(
        (score, [featureIndex, value]) => score + weights[classIndex][featureIndex] * value,
        intercepts[classIndex],
      ));
      const probabilities = softmax(scores);
      for (let classIndex = 0; classIndex < classes.length; classIndex += 1) {
        const error = probabilities[classIndex] - (sample.label === classIndex ? 1 : 0);
        interceptGradients[classIndex] += error / samples.length;
        for (const [featureIndex, value] of sample.vector) {
          weightGradients[classIndex][featureIndex] += error * value / samples.length;
        }
      }
    }
    for (let classIndex = 0; classIndex < classes.length; classIndex += 1) {
      intercepts[classIndex] -= learningRate * interceptGradients[classIndex];
      for (let featureIndex = 0; featureIndex < weights[classIndex].length; featureIndex += 1) {
        const gradient = weightGradients[classIndex][featureIndex] + regularization * weights[classIndex][featureIndex];
        weights[classIndex][featureIndex] -= learningRate * gradient;
      }
    }
  }
  return { classes, vocabulary, idf, weights, intercepts };
}

const examples = parseCsv(readFileSync(csvPath, 'utf8'));
const classes = [...new Set(examples.map((example) => example.category))].sort();
const holdout = examples.filter((_, index) => (index + 1) % 4 === 0);
const training = examples.filter((_, index) => (index + 1) % 4 !== 0);
const documentFrequency = new Map();
for (const example of training) {
  for (const term of new Set(makeTerms(example.description))) {
    documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
  }
}
const vocabulary = Object.fromEntries([...documentFrequency.keys()].sort().map((term, index) => [term, index]));
const idf = Object.keys(vocabulary).map((term) => Math.log((1 + training.length) / (1 + documentFrequency.get(term))) + 1);
const validationModel = train(training, classes, vocabulary, idf);
const validationResults = holdout.map((example) => {
  const vector = vectorize(example.description, vocabulary, idf);
  const scores = classes.map((_, classIndex) => vector.reduce(
    (score, [featureIndex, value]) => score + validationModel.weights[classIndex][featureIndex] * value,
    validationModel.intercepts[classIndex],
  ));
  const predicted = classes[scores.indexOf(Math.max(...scores))];
  return { ...example, predicted };
});
const correct = validationResults.filter((result) => result.predicted === result.category).length;

const finalDocumentFrequency = new Map();
for (const example of examples) {
  for (const term of new Set(makeTerms(example.description))) {
    finalDocumentFrequency.set(term, (finalDocumentFrequency.get(term) || 0) + 1);
  }
}
const finalVocabulary = Object.fromEntries([...finalDocumentFrequency.keys()].sort().map((term, index) => [term, index]));
const finalIdf = Object.keys(finalVocabulary).map((term) => Math.log((1 + examples.length) / (1 + finalDocumentFrequency.get(term))) + 1);
const model = train(examples, classes, finalVocabulary, finalIdf);
mkdirSync(dirname(modelPath), { recursive: true });
writeFileSync(modelPath, `${JSON.stringify({ ...model, trainingExamples: examples.length, algorithm: 'TF-IDF + multinomial Logistic Regression' }, null, 2)}\n`);
console.log(`Trained ${classes.length} categories from ${examples.length} synthetic descriptions.`);
console.log(`Deterministic holdout: ${correct}/${holdout.length} correct (${(100 * correct / holdout.length).toFixed(1)}%).`);
for (const description of ['Swiggy dinner', 'Uber ride', 'Amazon headphones', 'monthly rent payment']) {
  const result = predict(model, description);
  console.log(`${description} → ${result.category} (${(result.confidence * 100).toFixed(1)}% model probability)`);
}
console.log(`Model exported to ${modelPath}`);

