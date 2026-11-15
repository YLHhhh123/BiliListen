'use strict';
/**
 * afterPack：macOS ad-hoc 签名
 *
 * 为什么需要：Apple Silicon（arm64）内核要求所有可执行文件至少带 ad-hoc
 * 签名，完全未签名的 .app 双击直接报「已损坏」；Intel mac 上 Gatekeeper
 * 对未签名包也会拦截。没有开发者证书时用 `codesign --sign -`（ad-hoc）
 * 签名即可让系统接受执行 —— 不是开发者 ID 签名，不能过公证，但可以跑。
 *
 * Linux / Windows 上跳过（codesign 只存在于 macOS）。
 * 首次运行时用户需要「右键 → 打开」或 `xattr -dr com.apple.quarantine` 绕过
 * Gatekeeper 提示，README 与 Release 说明里都写了。
 */
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');

module.exports = async function afterPack(context) {
  if (process.platform !== 'darwin' || context.electronPlatformName !== 'darwin') return;
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  if (!fs.existsSync(appPath)) {
    console.warn(`[after-pack] 未找到 ${appPath}，跳过 ad-hoc 签名`);
    return;
  }
  console.log(`[after-pack] ad-hoc 签名 ${appPath}`);
  try {
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
    execFileSync('codesign', ['--verify', '--deep', appPath], { stdio: 'inherit' });
    console.log('[after-pack] ad-hoc 签名完成并校验通过');
  } catch (e) {
    console.error('[after-pack] ad-hoc 签名失败：' + (e.message || e));
    process.exit(1);
  }
};
