# 泽拓计划 · Supabase 邮件模板

在 Supabase Dashboard → Authentication → Email Templates 中选择对应条目，把建议主题填入 Subject，完整 HTML 粘贴到 Body 并保存。前 6 项属于 Authentication，后 7 项属于 Security；安全通知需分别启用。仅添加这些文件不会改变线上配置。

| Dashboard 条目 | 邮件正文 | 建议主题 |
| --- | --- | --- |
| Confirm sign up | [confirmation.html](confirmation.html) | [ZENTRIX] 确认注册 | Confirm your email |
| Invite user | [invite.html](invite.html) | [ZENTRIX] 邀请加入 | You’re invited to Project ZENTRIX |
| Magic link or OTP | [magic-link.html](magic-link.html) | [ZENTRIX] 登录 | Sign in to Project ZENTRIX |
| Change email address | [email-change.html](email-change.html) | [ZENTRIX] 确认更换邮箱 | Confirm your email change |
| Reset password | [recovery.html](recovery.html) | [ZENTRIX] 重置密码 | Reset your password |
| Reauthentication | [reauthentication.html](reauthentication.html) | [ZENTRIX] 验证身份 | Verify your identity |
| Password changed | [password-changed.html](password-changed.html) | [ZENTRIX] 密码已修改 | Your password has changed |
| Email address changed | [email-changed.html](email-changed.html) | [ZENTRIX] 邮箱已更换 | Your email address has changed |
| Phone number changed | [phone-changed.html](phone-changed.html) | [ZENTRIX] 手机号已更换 | Your phone number has changed |
| Sign-in method linked | [identity-linked.html](identity-linked.html) | [ZENTRIX] 已关联登录方式 | New sign-in method linked |
| Sign-in method removed | [identity-unlinked.html](identity-unlinked.html) | [ZENTRIX] 已移除登录方式 | Sign-in method removed |
| MFA method added | [mfa-factor-enrolled.html](mfa-factor-enrolled.html) | [ZENTRIX] 已添加多因素验证 | MFA method added |
| MFA method removed | [mfa-factor-unenrolled.html](mfa-factor-unenrolled.html) | [ZENTRIX] 已移除多因素验证 | MFA method removed |

- 确认 Supabase 的 Site URL 是公开可访问的站点根地址（不带末尾斜杠），并提供 `/images/zentrix-logo.png`。图片被拦截时仍会显示文字品牌。
- 开放账户注册确认邮件仅提供 8 位验证码；用户在 `/auth/verify-email` 输入邮箱和验证码完成验证。此流程使用 Supabase Authentication → Confirm sign up 模板中的 `{{ .Token }}`。请在测试账号上确认验证码模板和有效期设置。
- Magic link or OTP、Change email address、Reset password、Reauthentication 四种模板均只发送 `{{ .Token }}`，不包含 `{{ .ConfirmationURL }}`；本地 `supabase/config.toml` 的 `[auth.email].otp_length` 设为 `8`。部署到 Supabase Dashboard 时，也要把 Email OTP length 改为 8，并把这四份 HTML 分别更新到对应模板。Dashboard 配置不会因编辑本地文件而自动变更。
- 目前站点/API 尚未提供 Magic link 登录、用户自助重置密码、用户自助更换邮箱或重新验证身份的页面/API；这些模板只定义邮件内容，相关客户端流程需单独实现，并通过对应 `verifyOtp` 类型验证 8 位验证码。
- 支持邮箱使用主站公开的 `jim.lin@nexora-studios.tech`。上线前请确认收件人及发信配置，并关闭邮件服务商的链接追踪，避免改写验证链接。
