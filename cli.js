#!/usr/bin/env node
const { program } = require('commander');

program
    .command('build')
    .description('将 notes 中的笔记生成为静态网页')
    .action(() => {
        require('./build.js');
    });

program.parse(process.argv);