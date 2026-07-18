const fs = require('fs-extra');
const path = require('path');
const marked = require('marked');
const matter = require('gray-matter');

const SOURCE_DIR = './notes';
const OUTPUT_DIR = './dist';

// 递归获取所有 .md 文件（不依赖 glob）
async function getAllMdFiles(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...await getAllMdFiles(fullPath));
        } else if (entry.isFile() && entry.name.endsWith('.md')) {
            files.push(fullPath);
        }
    }
    return files;
}

function getExcerpt(content, len = 80) {
    const plain = content.replace(/#/g, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\n/g, ' ');
    return plain.length > len ? plain.slice(0, len) + '...' : plain;
}

async function buildGarden() {
    console.log('🌱 开始构建数字花园...');

    try {
        await fs.emptyDir(OUTPUT_DIR);
        await fs.ensureDir(OUTPUT_DIR);

        // 用自带的递归函数查找所有 .md 文件
        const mdFiles = await getAllMdFiles(SOURCE_DIR);
        console.log(`🔍 找到 ${mdFiles.length} 个 .md 文件`);

        if (mdFiles.length === 0) {
            console.log('⚠️ 没有找到 .md 文件，请先在 notes 文件夹里写点笔记！');
            return;
        }

        const notes = [];
        for (const filePath of mdFiles) {
            const fileContent = await fs.readFile(filePath, 'utf-8');
            const { data, content } = matter(fileContent);
            const title = data.title || path.basename(filePath, '.md');
            const htmlContent = marked.parse(content);
            const excerpt = getExcerpt(content);

            notes.push({
                title,
                tags: data.tags || ['未分类'],
                html: htmlContent,
                excerpt,
                slug: path.basename(filePath, '.md'),
                date: data.date || new Date().toISOString().split('T')[0]
            });
        }

        console.log(`📝 解析完成 ${notes.length} 篇笔记，正在生成页面...`);

        // -------- 生成首页 --------
        let noteCards = notes.map(n => `
            <a href="/notes/${n.slug}.html" class="card">
                <div class="card-header">
                    <h3>${n.title}</h3>
                    <span class="date">${n.date}</span>
                </div>
                <p class="excerpt">${n.excerpt}</p>
                <div class="tags">${n.tags.map(t => `<span class="tag">#${t}</span>`).join('')}</div>
            </a>
        `).join('');

        const indexHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>🌱 我的数字花园</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,"PingFang SC",sans-serif;background:#faf9f7;color:#2c2c2c;padding:40px 20px;line-height:1.7}.container{max-width:900px;margin:0 auto}.site-header{margin-bottom:40px;border-bottom:2px solid #e8e3dc;padding-bottom:20px;display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap}.site-header h1{font-size:28px;font-weight:600}.site-header h1 span{color:#b8a79a}.site-header .sub{color:#8a7a6a;font-size:14px}.site-header .count{background:#e8e3dc;padding:4px 14px;border-radius:30px;font-size:14px;color:#5a4a3a}.card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:24px;margin-top:10px}.card{display:block;background:#fff;border-radius:16px;padding:20px 22px 18px;box-shadow:0 2px 12px rgba(0,0,0,.04);border:1px solid #f0ede8;text-decoration:none;color:#2c2c2c;transition:transform .2s,box-shadow .25s}.card:hover{transform:translateY(-4px);box-shadow:0 12px 32px rgba(0,0,0,.07);border-color:#d6cdc4}.card-header{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:6px}.card-header h3{font-size:18px;font-weight:600;color:#1f1f1f}.card .date{font-size:12px;color:#b0a094}.card .excerpt{font-size:14px;color:#5a4f44;margin:8px 0 14px;line-height:1.6;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.card .tags{display:flex;flex-wrap:wrap;gap:6px}.card .tag{background:#f0ede8;padding:2px 12px;border-radius:30px;font-size:12px;color:#6a5e52}@media(max-width:600px){.site-header{flex-direction:column;align-items:flex-start;gap:10px}.card-grid{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="container">
    <header class="site-header">
        <div><h1>🌱 数字花园 <span>·</span></h1><div class="sub">${notes.length} 片叶子</div></div>
        <div class="count">📖 ${notes.length} 篇</div>
    </header>
    <div class="card-grid">${noteCards}</div>
    <footer style="margin-top:48px;text-align:center;font-size:13px;color:#b0a8a0;border-top:1px solid #f0ede8;padding-top:20px;">
        ✦ 用 my-garden 构建 · ${new Date().toLocaleString()}
    </footer>
</div>
</body>
</html>`;

        await fs.writeFile(path.join(OUTPUT_DIR, 'index.html'), indexHTML);
        console.log('✅ 首页已生成');

        // -------- 生成详情页 --------
        await fs.ensureDir(path.join(OUTPUT_DIR, 'notes'));
        for (const note of notes) {
            const detailHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${note.title} · 数字花园</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:-apple-system,"PingFang SC",sans-serif;background:#faf9f7;color:#2c2c2c;padding:40px 20px;line-height:1.7;display:flex;justify-content:center;align-items:flex-start}.detail-container{max-width:720px;width:100%;background:#fff;border-radius:24px;padding:40px 48px;box-shadow:0 4px 20px rgba(0,0,0,.03);border:1px solid #f0ede8}.back-link{display:inline-block;margin-bottom:24px;color:#b0a094;text-decoration:none;font-size:14px}.back-link:hover{color:#5a4a3a}.detail-container h1{font-size:30px;font-weight:700;margin-bottom:12px}.detail-container .meta{display:flex;flex-wrap:wrap;gap:10px 20px;margin-bottom:28px;color:#8a7a6a;font-size:14px;border-bottom:1px solid #f0ede8;padding-bottom:18px}.detail-container .meta .tag{background:#f0ede8;padding:2px 14px;border-radius:30px;font-size:13px;color:#5a4a3a}.detail-container .content{font-size:16px;line-height:1.85;color:#2c2c2c}.detail-container .content h2{font-size:24px;margin:28px 0 12px}.detail-container .content h3{font-size:20px;margin:24px 0 10px}.detail-container .content p{margin:0 0 18px}.detail-container .content ul,.detail-container .content ol{padding-left:24px;margin:0 0 18px}.detail-container .content blockquote{border-left:4px solid #d6cdc4;padding-left:20px;color:#6a5e52;margin:0 0 18px}.detail-container .content code{background:#f4f1ed;padding:2px 8px;border-radius:6px;font-size:14px}.detail-container .content pre{background:#f4f1ed;padding:16px 20px;border-radius:12px;overflow-x:auto;font-size:14px;margin:0 0 18px}.detail-container .content img{max-width:100%;border-radius:12px;margin:10px 0 18px}@media(max-width:600px){.detail-container{padding:24px 20px}.detail-container h1{font-size:24px}}
</style>
</head>
<body>
<div class="detail-container">
    <a href="/" class="back-link">← 返回花园</a>
    <h1>${note.title}</h1>
    <div class="meta"><span>📅 ${note.date}</span>${note.tags.map(t => `<span class="tag">#${t}</span>`).join('')}</div>
    <div class="content">${note.html}</div>
    <footer style="margin-top:48px;border-top:1px solid #f0ede8;padding-top:18px;font-size:13px;color:#b0a8a0;text-align:center;">
        ✦ 用 my-garden 构建 · ${new Date().toLocaleString()}
    </footer>
</div>
</body>
</html>`;
            await fs.writeFile(path.join(OUTPUT_DIR, 'notes', `${note.slug}.html`), detailHTML);
        }

        console.log(`✅ 花园构建完成！共 ${notes.length} 篇笔记`);
        console.log(`📂 请查看 ${OUTPUT_DIR}/index.html`);
    } catch (err) {
        console.error('❌ 构建失败:', err.message);
        console.error(err.stack);
    }
}

buildGarden();