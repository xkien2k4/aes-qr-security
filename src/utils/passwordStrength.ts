export interface PasswordStrengthInfo {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
  textClass: string;
  hint: string;
}

/**
 * Evaluates password entropy heuristically for user feedback.
 * Always pairs color with explicit Vietnamese text labels (accessibility).
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthInfo {
  if (!password) {
    return {
      score: 0,
      label: 'Chưa nhập mật khẩu',
      barClass: 'bg-slate-700',
      textClass: 'text-slate-400',
      hint: 'Khuyến nghị tối thiểu 12 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
    };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^a-zA-Z0-9]/.test(password)) points += 1;

  if (password.length < 6 || points <= 1) {
    return {
      score: 1,
      label: 'Yếu',
      barClass: 'bg-rose-500',
      textClass: 'text-rose-400',
      hint: 'Mật khẩu quá ngắn hoặc dễ đoán. Nên thêm chữ hoa, số và ký tự đặc biệt.',
    };
  }

  if (points === 2) {
    return {
      score: 2,
      label: 'Trung bình',
      barClass: 'bg-amber-500',
      textClass: 'text-amber-400',
      hint: 'Nên kéo dài tối thiểu 12 ký tự và kết hợp thêm ký tự đặc biệt.',
    };
  }

  if (points === 3 || points === 4) {
    return {
      score: 3,
      label: 'Khá mạnh',
      barClass: 'bg-blue-500',
      textClass: 'text-blue-400',
      hint: 'Độ mạnh tốt cho mã hóa AES-256-GCM kết hợp PBKDF2-HMAC-SHA256.',
    };
  }

  return {
    score: 4,
    label: 'Rất mạnh',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-400',
    hint: 'Mật khẩu có độ phức tạp cao, chống dò quét brute-force rất hiệu quả.',
  };
}
