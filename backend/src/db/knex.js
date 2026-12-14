import knex from 'knex';
import config from '../../knexfile.js';

export const knexConnection = knex(config.development);
