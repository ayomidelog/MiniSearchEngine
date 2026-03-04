'use strict';

const BOOLEAN_OPERATORS = /\b(AND|OR|NOT)\b/;
const HAS_BOOLEAN_OP = /\b(AND|OR|NOT)\b/;
const PHRASE_REGEX = /"([^"]+)"/g;
const WILDCARD_REGEX = /\w+\*/g;
const FUZZY_REGEX = /(\w+)~/;
const FIELD_REGEX = /(\w+):(\S+)/g;
const SPECIAL_CHARS_REGEX = /[<>{}[\]\\^~`|]/g;
const DOUBLE_SPACE = /\s+/g;

class QueryParser {
  parse(queryString) {
    const sanitized = this.sanitize(queryString);

    const phrases = this.parsePhrase(sanitized);
    const fields = this.parseFieldSpecific(sanitized);
    const wildcards = this.parseWildcard(sanitized);
    const fuzzy = this.parseFuzzy(sanitized);
    const { must, mustNot, should } = this.parseBoolean(sanitized);
    const terms = this.tokenizeQuery(sanitized);

    let type = 'simple';
    if (phrases.length > 0) type = 'phrase';
    if (HAS_BOOLEAN_OP.test(sanitized) && (must.length > 0 || mustNot.length > 0)) type = 'boolean';
    if (wildcards.length > 0) type = 'wildcard';
    if (fuzzy.length > 0) type = 'fuzzy';
    if (Object.keys(fields).length > 0) type = 'field';

    return {
      type,
      terms,
      phrases,
      must,
      mustNot,
      should,
      boost: {},
      original: queryString,
      wildcards,
      fuzzy,
      fields,
    };
  }

  parseBoolean(query) {
    const must = [];
    const mustNot = [];
    const should = [];

    const clean = query.replace(PHRASE_REGEX, '').trim();
    const tokens = clean.split(/\s+/);

    let i = 0;
    while (i < tokens.length) {
      const token = tokens[i];
      if (token === 'NOT' && i + 1 < tokens.length) {
        mustNot.push(tokens[i + 1]);
        i += 2;
      } else if (token === 'AND' && i + 1 < tokens.length) {
        must.push(tokens[i + 1]);
        i += 2;
      } else if (token === 'OR' && i + 1 < tokens.length) {
        should.push(tokens[i + 1]);
        i += 2;
      } else if (!BOOLEAN_OPERATORS.test(token) && token.length > 0) {
        if (i + 1 < tokens.length && tokens[i + 1] === 'AND') {
          must.push(token);
        } else {
          should.push(token);
        }
        i++;
      } else {
        i++;
      }
    }

    return { must, mustNot, should };
  }

  parsePhrase(query) {
    const phrases = [];
    let match;
    const regex = new RegExp(PHRASE_REGEX.source, 'g');
    while ((match = regex.exec(query)) !== null) {
      phrases.push(match[1].trim());
    }
    return phrases;
  }

  parseWildcard(query) {
    return (query.match(WILDCARD_REGEX) || []).map((w) => w.slice(0, -1));
  }

  parseFuzzy(query) {
    const fuzzy = [];
    let match;
    const regex = new RegExp(FUZZY_REGEX.source, 'g');
    while ((match = regex.exec(query)) !== null) {
      fuzzy.push(match[1]);
    }
    return fuzzy;
  }

  parseFieldSpecific(query) {
    const fields = {};
    let match;
    const regex = new RegExp(FIELD_REGEX.source, 'g');
    while ((match = regex.exec(query)) !== null) {
      fields[match[1]] = match[2];
    }
    return fields;
  }

  sanitize(query) {
    if (!query || typeof query !== 'string') return '';
    return query
      .replace(SPECIAL_CHARS_REGEX, ' ')
      .replace(DOUBLE_SPACE, ' ')
      .trim()
      .slice(0, 500);
  }

  tokenizeQuery(query) {
    if (!query) return [];
    return query
      .replace(PHRASE_REGEX, '')
      .replace(FIELD_REGEX, '')
      .split(/\s+/)
      .map((t) => t.replace(/[~*]$/, '').trim())
      .filter((t) => t && !BOOLEAN_OPERATORS.test(t) && t.length > 0);
  }
}

module.exports = QueryParser;
