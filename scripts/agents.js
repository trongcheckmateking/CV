import { readdir, readFile } from 'node:fs/promises';
import { parse } from 'smol-toml';

const directory = new URL('../.codex/agents/', import.meta.url);

// A local preview for readers without Codex. No model calls or filesystem writes.
export async function roster() {
  const files = (await readdir(directory)).filter((file) => file.endsWith('.toml')).sort();
  return Promise.all(
    files.map(async (file) => {
      const role = parse(await readFile(new URL(file, directory), 'utf8'));
      for (const key of ['name', 'description', 'developer_instructions']) {
        if (typeof role[key] !== 'string' || !role[key].trim())
          throw new Error(file + ' thiếu ' + key);
      }
      if (!/^sv_[a-z_]+$/.test(role.name) || file !== role.name + '.toml')
        throw new Error('Tên vai trò phải trùng tên tệp ' + file);
      return role;
    }),
  );
}

if (import.meta.main) {
  const roles = await roster();
  const [name, ...task] = process.argv.slice(2);
  if (!name) {
    for (const role of roles) console.log(role.name.padEnd(14), role.description);
    console.log(
      '\nXem hướng dẫn hoặc tạo lời nhắc cục bộ bằng npm run agents -- sv_cv "Phân tích fall-13"',
    );
  } else {
    const role = roles.find((r) => r.name === name);
    if (!role) {
      console.error('Không có vai trò này. Dùng npm run agents để xem danh sách.');
      process.exitCode = 1;
    } else {
      console.log('# SafeVision · ' + name + '\n');
      console.log(
        'Áp dụng hướng dẫn trong AGENTS.md của repo này. Không chia sẻ video hay thông tin camera.\n',
      );
      console.log(role.developer_instructions.trim());
      if (task.length) console.log('\n## Nhiệm vụ\n\n' + task.join(' '));
    }
  }
}
