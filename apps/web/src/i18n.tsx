import { createContext, useContext, type ReactNode } from 'react'
import type { Language } from '@kakisteps/domain'

export type { Language }

/** Bilingual copy. Keys are stable ids; values hold both languages. */
const STRINGS = {
  appName: { en: 'KakiSteps SG', 'zh-CN': 'KakiSteps SG' },
  tagline: {
    en: 'One message or photo. One clear and safe next step.',
    'zh-CN': '一条消息或一张照片，一个清晰安全的下一步。'
  },
  homeTitle: { en: 'How can I help you today?', 'zh-CN': '今天我能帮您什么？' },
  manualAnalysis: { en: 'Analyse a message or photo', 'zh-CN': '分析一条消息或一张照片' },
  manualAnalysisDesc: {
    en: 'Understand a letter, notice, label or message in one step.',
    'zh-CN': '一步看懂信件、通知、标签或消息。'
  },
  whatsappGuard: { en: 'WhatsApp Guard', 'zh-CN': 'WhatsApp 守护' },
  whatsappGuardDesc: {
    en: 'Watch new messages and warn you about scams.',
    'zh-CN': '持续留意新消息，发现诈骗及时提醒您。'
  },
  demoFixtures: { en: 'Try a demo sample', 'zh-CN': '试用演示样本' },
  demoFixturesDesc: {
    en: 'See how it works with safe built-in examples.',
    'zh-CN': '用内置安全样本体验完整流程。'
  },
  settings: { en: 'Settings', 'zh-CN': '设置' },
  backHome: { en: 'Back to Home', 'zh-CN': '返回首页' },
  back: { en: 'Back', 'zh-CN': '返回' },
  continue: { en: 'Continue', 'zh-CN': '继续' },
  cancel: { en: 'Cancel', 'zh-CN': '取消' },
  confirm: { en: 'Confirm', 'zh-CN': '确认' },
  retry: { en: 'Retry', 'zh-CN': '重试' },
  loading: { en: 'Loading…', 'zh-CN': '加载中…' },
  language: { en: 'Language', 'zh-CN': '语言' },
  english: { en: 'English', 'zh-CN': 'English' },
  chinese: { en: '简体中文', 'zh-CN': '简体中文' },

  // Analyse flow
  chooseInput: { en: 'What would you like to check?', 'zh-CN': '您想检查什么？' },
  takePhoto: { en: 'Take a photo', 'zh-CN': '拍照' },
  uploadImage: { en: 'Upload an image', 'zh-CN': '上传图片' },
  typeText: { en: 'Type or paste text', 'zh-CN': '输入或粘贴文字' },
  useDemo: { en: 'Use a demo sample', 'zh-CN': '使用演示样本' },
  textPlaceholder: {
    en: 'Paste the message, letter or notice here…',
    'zh-CN': '请把消息、信件或通知粘贴到这里…'
  },
  confirmContent: { en: 'Check the content before we analyse it', 'zh-CN': '分析前请先确认内容' },
  confirmCloudNote: {
    en: 'This content will be sent to a secure cloud model for analysis.',
    'zh-CN': '此内容将发送到安全的云端模型进行本次分析。'
  },
  consentNeeded: {
    en: 'Please agree to cloud processing before analysing.',
    'zh-CN': '分析前请先同意云端处理。'
  },
  analyseNow: { en: 'Analyse now', 'zh-CN': '开始分析' },
  analysing: { en: 'Reading and checking…', 'zh-CN': '正在读取和判断…' },
  analysingHint: {
    en: 'Please wait a moment. Do not close this page.',
    'zh-CN': '请稍候，请勿关闭本页面。'
  },
  changeInput: { en: 'Change input', 'zh-CN': '更换内容' },
  emptyTextError: { en: 'Please enter or paste some text first.', 'zh-CN': '请先输入或粘贴一些文字。' },
  imageError: { en: 'That file is not a supported image or is too large.', 'zh-CN': '该文件不是受支持的图片，或文件过大。' },

  // Result
  whatIsThis: { en: 'What is this?', 'zh-CN': '这是什么？' },
  whatToDo: { en: 'What to do now', 'zh-CN': '现在该做什么' },
  evidence: { en: 'Why we think this', 'zh-CN': '判断依据' },
  confidence: { en: 'Confidence', 'zh-CN': '把握程度' },
  when: { en: 'Date & time', 'zh-CN': '日期与时间' },
  where: { en: 'Location', 'zh-CN': '地点' },
  riskLow: { en: 'Low risk', 'zh-CN': '低风险' },
  riskMedium: { en: 'Medium risk', 'zh-CN': '中风险' },
  riskHigh: { en: 'High risk', 'zh-CN': '高风险' },
  risk: { en: 'Risk', 'zh-CN': '风险' },
  readAloud: { en: 'Read aloud', 'zh-CN': '朗读' },
  stopReading: { en: 'Stop reading', 'zh-CN': '停止朗读' },
  analyseAgain: { en: 'Analyse something else', 'zh-CN': '分析其他内容' },
  notAnalyzedTitle: { en: 'We could not finish the analysis', 'zh-CN': '本次未能完成分析' },
  notAnalyzedBody: {
    en: 'Please check your connection and try again. We cannot say whether this is safe.',
    'zh-CN': '请检查网络后重试。我们无法判断其是否安全。'
  },
  highStop: { en: 'Stop. Do not pay, share a code, or click any link.', 'zh-CN': '请停止。不要付款、不要提供验证码、不要点击任何链接。' },

  // Safe actions
  createReminder: { en: 'Create a reminder', 'zh-CN': '创建日历提醒' },
  shareFamily: { en: 'Share with family', 'zh-CN': '分享给家人' },
  call1799: { en: 'Call ScamShield 1799', 'zh-CN': '拨打反诈专线 1799' },
  openOfficial: { en: 'Open official website', 'zh-CN': '打开官方网站' },
  noDateForReminder: { en: 'No clear date available for a reminder.', 'zh-CN': '没有可用于提醒的明确日期。' },

  // Guard
  guardIntroTitle: { en: 'How WhatsApp Guard works', 'zh-CN': 'WhatsApp 守护如何工作' },
  guardDoes: {
    en: 'It only reads new incoming text and image messages and warns you about medium or high-risk scams.',
    'zh-CN': '它只读取新收到的文字和图片消息，发现中高风险诈骗时提醒您。'
  },
  guardDoesNot: {
    en: 'It never sends, replies, forwards, marks messages read, or reads your full chat history.',
    'zh-CN': '它不会发送、回复、转发、标记已读，也不会读取您的完整聊天记录。'
  },
  startSetup: { en: 'Start setup', 'zh-CN': '开始设置' },
  dataHandling: { en: 'Data handling', 'zh-CN': '数据处理说明' },
  dataHandlingBody: {
    en: 'Only the text or image of a new message is sent to the cloud model. We keep only short redacted notes of medium/high risk alerts. Your QR and login credentials are never shared.',
    'zh-CN': '仅新消息的文字或图片会发送到云端模型。我们只保存中高风险告警的简短脱敏记录。您的 QR 和登录凭证绝不会被分享。'
  },
  consentMonitoring: { en: 'I agree to continuous monitoring of new messages.', 'zh-CN': '我同意持续监听新消息。' },
  consentCloud: { en: 'I agree to send message content to the cloud model.', 'zh-CN': '我同意将消息内容发送到云端模型。' },
  accountName: { en: 'Give this connection a name', 'zh-CN': '为这次连接起个名字' },
  accountNameHint: { en: 'For example “Mum’s phone”. You can skip this step.', 'zh-CN': '例如“妈妈的手机”。也可以跳过。' },
  accountNamePlaceholder: { en: 'My WhatsApp', 'zh-CN': '我的 WhatsApp' },
  generateQr: { en: 'Show the QR code', 'zh-CN': '显示二维码' },
  qrPreparing: { en: 'Preparing the QR code…', 'zh-CN': '正在准备二维码…' },
  qrInstruction: {
    en: 'Open WhatsApp on your phone, go to Linked devices, and scan this code.',
    'zh-CN': '在手机上打开 WhatsApp，进入“已连接的设备”，扫描此二维码。'
  },
  qrExpired: { en: 'This QR code has expired.', 'zh-CN': '此二维码已过期。' },
  refreshQr: { en: 'Show a new QR code', 'zh-CN': '重新生成二维码' },
  connecting: { en: 'Connecting…', 'zh-CN': '正在连接…' },
  connected: { en: 'Connected and protecting', 'zh-CN': '已连接并守护中' },
  reconnecting: { en: 'Reconnecting…', 'zh-CN': '正在重新连接…' },
  disconnected: { en: 'Disconnected', 'zh-CN': '已断开' },
  needReauth: { en: 'Please scan the QR code again', 'zh-CN': '请重新扫描二维码' },
  paused: { en: 'Monitoring paused', 'zh-CN': '监听已暂停' },
  monitoring: { en: 'Monitoring on', 'zh-CN': '监听已开启' },
  pauseMonitoring: { en: 'Pause monitoring', 'zh-CN': '暂停监听' },
  resumeMonitoring: { en: 'Resume monitoring', 'zh-CN': '恢复监听' },
  goToGuard: { en: 'Open Guard dashboard', 'zh-CN': '打开守护面板' },

  // Alerts
  alerts: { en: 'Alerts', 'zh-CN': '告警' },
  noAlerts: { en: 'No alerts. We will warn you here if a risky message arrives.', 'zh-CN': '暂无告警。如有可疑消息，我们会在这里提醒您。' },
  unreadAlerts: { en: 'new risk alerts', 'zh-CN': '条新的风险告警' },
  from: { en: 'From', 'zh-CN': '来自' },
  time: { en: 'Time', 'zh-CN': '时间' },
  category: { en: 'Category', 'zh-CN': '类别' },
  messageExcerpt: { en: 'Message excerpt', 'zh-CN': '消息摘要' },
  trigger: { en: 'What raised the alert', 'zh-CN': '触发告警的内容' },
  markHandled: { en: 'Mark as handled', 'zh-CN': '标记为已处理' },
  markFalsePositive: { en: 'Mark as a false alarm', 'zh-CN': '标记为误报' },
  handled: { en: 'Handled', 'zh-CN': '已处理' },
  falsePositive: { en: 'False alarm', 'zh-CN': '误报' },
  all: { en: 'All', 'zh-CN': '全部' },
  clearAlerts: { en: 'Clear all alerts', 'zh-CN': '清空全部告警' },
  clearAlertsConfirm: {
    en: 'This removes saved alerts but keeps your WhatsApp connection and trusted contacts. Continue?',
    'zh-CN': '这会清除已保存的告警，但不会断开 WhatsApp 或删除可信联系人。继续吗？'
  },
  loadMore: { en: 'Load more', 'zh-CN': '加载更多' },

  // Trusted contacts
  trustedContacts: { en: 'Trusted contacts', 'zh-CN': '可信联系人' },
  trustedDesc: {
    en: 'Messages from these numbers skip the cloud scam check.',
    'zh-CN': '来自这些号码的消息会跳过云端诈骗检查。'
  },
  noTrusted: { en: 'No trusted contacts yet.', 'zh-CN': '暂无可信联系人。' },
  addContact: { en: 'Add a contact', 'zh-CN': '添加联系人' },
  contactName: { en: 'Name', 'zh-CN': '姓名' },
  contactNumber: { en: 'Phone number (with country code)', 'zh-CN': '电话号码（含国家区号）' },
  contactNumberHint: { en: 'For example +65 9123 4567', 'zh-CN': '例如 +65 9123 4567' },
  save: { en: 'Save', 'zh-CN': '保存' },
  delete: { en: 'Delete', 'zh-CN': '删除' },
  deleteContactConfirm: { en: 'Delete this trusted contact?', 'zh-CN': '删除这位可信联系人吗？' },
  invalidNumber: { en: 'Please enter a valid phone number with country code.', 'zh-CN': '请输入带国家区号的有效电话号码。' },

  // Settings / destructive
  speechSetting: { en: 'Read results aloud automatically', 'zh-CN': '自动朗读结果' },
  whatsappConnection: { en: 'WhatsApp connection', 'zh-CN': 'WhatsApp 连接' },
  disconnectWhatsapp: { en: 'Disconnect WhatsApp', 'zh-CN': '断开 WhatsApp' },
  disconnectConfirm: {
    en: 'This unlinks the device and removes saved WhatsApp authorisation. You will need to scan a new QR code next time. Continue?',
    'zh-CN': '这会解除设备连接并删除已保存的 WhatsApp 授权。下次需要重新扫码。继续吗？'
  },
  eraseData: { en: 'Erase all my data', 'zh-CN': '清除我的全部数据' },
  eraseConfirm: {
    en: 'This deletes your WhatsApp authorisation, alerts, settings, trusted contacts and this device session. This cannot be undone. Continue?',
    'zh-CN': '这会删除您的 WhatsApp 授权、告警、设置、可信联系人和本设备会话。此操作无法撤销。继续吗？'
  },
  erased: { en: 'All data erased. Starting fresh.', 'zh-CN': '已全部清除，将重新开始。' },
  consentStatus: { en: 'Cloud processing consent', 'zh-CN': '云端处理同意状态' },
  consented: { en: 'Agreed', 'zh-CN': '已同意' },
  notConsented: { en: 'Not agreed yet', 'zh-CN': '尚未同意' },
  status: { en: 'Status', 'zh-CN': '状态' },
  demoControls: { en: 'Demo controls', 'zh-CN': '演示控制' },
  demoControlsDesc: { en: 'Simulate the demo without a real phone.', 'zh-CN': '无需真实手机即可模拟演示。' },
  simulateScan: { en: 'Simulate QR scan', 'zh-CN': '模拟扫码' },
  injectSafe: { en: 'Inject a safe message', 'zh-CN': '注入安全消息' },
  injectScamText: { en: 'Inject a scam text', 'zh-CN': '注入诈骗文字' },
  injectScamImage: { en: 'Inject a scam image', 'zh-CN': '注入诈骗图片' },

  // System
  offline: { en: 'You are offline. Some features may not work.', 'zh-CN': '当前网络离线，部分功能不可用。' },
  serverDown: { en: 'Cannot reach the server. Retrying…', 'zh-CN': '无法连接服务器，正在重试…' },
  notFound: { en: 'This page does not exist.', 'zh-CN': '页面不存在。' },
  errorGeneric: { en: 'Something went wrong. Please try again.', 'zh-CN': '出了点问题，请重试。' }
} as const

export type StringKey = keyof typeof STRINGS

export interface I18nValue {
  language: Language
  setLanguage: (l: Language) => void
  t: (key: StringKey) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({
  language,
  setLanguage,
  children
}: {
  language: Language
  setLanguage: (l: Language) => void
  children: ReactNode
}) {
  const t = (key: StringKey): string => STRINGS[key][language]
  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>{children}</I18nContext.Provider>
  )
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used within I18nProvider')
  return ctx
}
