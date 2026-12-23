/* studymate — zero-dependency UI localisation. English is the explicit first-run default. */
'use strict';
(() => {
  const en = {
    kindAudioRecording:'Spoken response',recordOnSpark:'Use the Record button on Spark to record your response.',
    qtiFirstShort:'QTI first',qtiNoApi:'No AI request needed.',qtiFirstNotice:'Published QTI answer declarations are checked before these fallback modes.',qtiLabel:'Verified QTI',qtiMixed:'QTI + fallback',qtiExplanation:'Matched to the published correct-response declaration. Review before submitting.',
    copyPrompt:'Copy exercise',copyPromptHint:'Copy the complete current exercise, including instructions and options.',copiedPrompt:'Complete exercise copied.',navAnswers:'Answers',appSubtitle:'Your study companion',settings:'Settings',setup:'Preferences',general:'General',providers:'AI providers',privacy:'Privacy',study:'STUDY WORKSPACE',ready:'Ready to help',singleMode:'Single AI',compareMode:'Compare AIs',offlineMode:'Rules only',
    heroTitle:'One question at a time.',heroDetail:'Read the open exercise, review answers, then fill them on Spark.',scan:'Scan page',solveFill:'Solve',stepRead:'Read',stepSolve:'Solve',stepFill:'Fill',statusStarting:'Getting ready…',emptyTitle:'Your exercise will appear here',emptyDescription:'Open an assignment on Spark, then scan the page to begin.',openExercise:'CURRENT EXERCISE',copy:'Copy',solve:'Solve',apply:'Fill selected answers',reviewTitle:'Before you submit',reviewText:'Review the answers on Spark. Submission is always an explicit action.',submitNext:'Done & next',submitHint:'After the Spark submission button becomes inactive, open Next only if available.',privacyFooter:'QTI answers stay on device. Only unmatched questions use your selected API.',
    question:'Question',answered:'Answered',kindDropdown:'MULTIPLE CHOICE',kindText:'FILL IN',kindOrder:'PUT IN ORDER',kindWordPool:'MATCH PHRASES',kindCorrection:'CORRECT',kindManual:'CONTENT',kindOther:'EXERCISE',optionsLabel:'Options',answer:'Answer',chooseAnswer:'Choose an answer',answerPlaceholder:'Solve or type an answer',manualOnly:'This exercise needs manual interaction on Spark.',noAnswer:'No answer yet.',notAutoFill:'Automatic filling is not supported for this type.',compareAnswer:'Comparison',yourChoice:'Your choice',rules:'Rules',choiceSelected:'Selected after reviewing model results.',manuallyEdited:'Edited manually.',chooseAlternative:'Choose this answer; review before filling',
    count:'{n} items recognised · frame {frame}',scanning:'Finding the exercise in its frames…',needSpark:'Open an exercise on learn.eltngl.com first.',noExercise:'No exercise found. Wait for it to load, then scan again.',readReady:'Exercise found. Choose Solve & fill to continue.',solving:'Generating answers…',solveFailed:'Could not run the solver.',readyCount:'{mode}: {n}/{total} answers available for review.',notReady:'No verified answers to fill.',filling:'Filling answers on Spark…',fillFailed:'Could not send the fill request.',fillReport:'Confirmed {filled} · manual {manual} · uncertain {uncertain} · skipped {skipped}',fillDone:'{n} answers processed. Check Spark before submitting.',copied:'Questions and answers copied.',copyFailed:'Copy failed: {error}',missing:'[blank]',alternatives:'Alternatives',
    submitAsk:'Submit answers on Spark? This may affect your score. Continue only after checking all answers.',submitCheck:'Checking the Spark submission control…',submitBlocked:'Submission paused: {reason}',submitDone:'Answers were checked. {detail}',submitNextDone:'Spark changed the submission control to inactive; Next requested. Gradebook save is not independently verified.',submitNoNext:'Spark changed the submission control to inactive. Gradebook save is not independently verified.',submitWarning:'The site did not confirm submission; no next click was attempted.',autoUnavailable:'Complete and confirm every answer before submission.',autoNotApplied:'Fill and verify all answers first.',autoUnsupported:'Some exercise items cannot be filled automatically.',
    sidebarCustomize:'CUSTOMIZE',navGeneral:'General',navProviders:'AI connections',navPrivacy:'Privacy',localSettings:'Stored in this browser',topbar:'studymate / SETTINGS',introKicker:'PERSONALIZE',introTitle:'Make it yours.',introDescription:'A calm place to choose your AI, language, appearance and submission preferences.',appearanceKicker:'01 / APPEARANCE',appearanceTitle:'Language & appearance',appearanceDescription:'Choose the language and color scheme that suit your workflow.',language:'Display language',languageHelp:'English is the default for a new installation.',theme:'Appearance',systemTheme:'System',lightTheme:'Light',darkTheme:'Dark',
    modeKicker:'02 / ANSWERS',modeTitle:'How answers are generated',modeDescription:'Published QTI answers are checked first. Select an AI fallback for unmatched items.',oneAI:'Single AI',oneAIDesc:'Use the selected API profile.',compareAI:'Compare AIs',compareAIDesc:'Compare answers from multiple models.',oldRules:'Legacy rules',oldRulesDesc:'No API; limited coverage.',primaryProfile:'Primary API profile',primaryHelp:'Used in Single AI mode.',compareNote:'Comparison uses enabled profiles. Multiple API calls may cost extra; review disagreements.',offlineNote:'The existing rule-based solver remains available for compatibility only.',
    automationKicker:'03 / WORKFLOW',automationTitle:'Submission controls',automationDescription:'Only submit after you explicitly request it.',nextToggleTitle:'Move to next exercise',nextToggleDesc:'After an observed submission UI change, use Next only if there is exactly one available control.',autoSafety:'Submission requires explicit confirmation and verified filled answers. Uses Spark Submit to Gradebook when available, otherwise Check Answers. A disabled button does not prove the gradebook saved successfully.',
    providersKicker:'04 / CONNECTIONS',providersTitle:'AI providers',providersDescription:'Keep separate endpoints, keys and models.',existingAPIs:'Your API profiles',chooseEdit:'Select one to edit',addProvider:'Add a provider',add:'Add',selectedConfig:'SELECTED PROFILE',editAPI:'Edit connection',remove:'Remove',profileName:'Display name',profileNameExample:'e.g. Gemini · quick',providerLabel:'Provider',modelID:'Model ID',modelHelp:'A model supported by your provider',endpoint:'API endpoint',endpointExample:'https://example.com/v1/chat/completions',endpointHelp:'OpenAI-compatible Chat Completions endpoint.',apiKey:'API key',keyOptional:'not needed for local Ollama',enterKey:'Enter your key',show:'Show',hide:'Hide',compareToggle:'Include in comparison',compareToggleDesc:'Use this model when Compare AIs is selected.',advanced:'Advanced options',responseFormat:'Response format',responseHelp:'If the server rejects response_format, choose Prompt only. Native Anthropic API is not supported.',
    privacyKicker:'05 / TRUST',privacyTitle:'Your data, your control',privacyDescription:'Choose where your exercise content is sent.',privacyTitle1:'Exercise content only',privacyText1:'For API calls, the extension sends questions and answer choices, not Spark cookies, sign-in tokens or assignment URLs.',privacyTitle2:'Keys stay in Chrome',privacyText2:'Keys are stored in chrome.storage.local, not synced to GitHub. This is not a hardened vault for compromised devices.',privacyTitle3:'Submitting is deliberate',privacyText3:'The extension never submits without a button press and confirmation. Custom endpoints should be trusted services.',saved:'Settings saved',dirty:'Unsaved changes',current:'Current settings',saveHelp:'Save to apply preferences and grant endpoint permissions.',save:'Save changes',maxProfiles:'Up to 8 profiles are allowed.',noProfiles:'No API profiles yet. Add a provider to begin.',unnamed:'Unnamed API',compareOn:'comparison on',compareOff:'comparison off',primary:'PRIMARY',editProfile:'Edit {name}',deleteAsk:'Remove “{name}” from the working list? Save to confirm.',providerChanged:'Provider changed. Enter a key for the new service.',serverChanged:'API server changed. The old key was cleared.',savedProfiles:'Saved {n} profiles. Mode: {mode}.',loadFailed:'Could not load preferences: {error}',noAPISelected:'Select an API profile for this mode.',compareNeedsTwo:'Comparison needs at least two enabled API profiles.',permissionsDenied:'Endpoint permission was not granted. Nothing was saved.',
    submitControlMissing:'No unambiguous enabled Spark Submit to Gradebook / Check Answers control was found.',submitAlready:'This exercise may already have been submitted.',submitUnverified:'Not all answers could be verified on the page.',submitChanged:'The exercise changed. Scan and fill again.',submitClicked:'Submission control clicked; no reliable UI transition observed. Do not retry until you check Spark.',nextControlMissing:'No confirmed Next control is available.',submitConfirmed:'Spark indicated the check state changed.',
  };
  const vi = {
    kindAudioRecording:'Trả lời bằng giọng nói',recordOnSpark:'Dùng nút Record trên Spark để thu âm câu trả lời của bạn.',
    qtiFirstShort:'Ưu tiên QTI',qtiNoApi:'Không cần gọi AI.',qtiFirstNotice:'Đáp án QTI công bố trong bài được kiểm tra trước các phương án dự phòng này.',qtiLabel:'QTI đã xác minh',qtiMixed:'QTI + dự phòng',qtiExplanation:'Đối chiếu với đáp án được khai báo trong dữ liệu bài. Hãy xem lại trước khi nộp.',
    copyPrompt:'Sao chép đề',copyPromptHint:'Sao chép toàn bộ đề bài, hướng dẫn và lựa chọn.',copiedPrompt:'Đã sao chép đầy đủ đề bài.',navAnswers:'Lời giải',appSubtitle:'Trợ lý học tập',settings:'Cài đặt',setup:'Tùy chỉnh',general:'Tổng quan',providers:'Nhà cung cấp AI',privacy:'Quyền riêng tư',study:'KHÔNG GIAN HỌC TẬP',ready:'Sẵn sàng hỗ trợ',singleMode:'Một AI',compareMode:'So sánh AI',offlineMode:'Quy tắc cũ',heroTitle:'Tập trung từng câu hỏi.',heroDetail:'Đọc bài, xem lại đáp án rồi điền trực tiếp trên Spark.',scan:'Quét bài',solveFill:'Giải bài',stepRead:'Đọc',stepSolve:'Giải',stepFill:'Điền',statusStarting:'Đang chuẩn bị…',emptyTitle:'Bài tập sẽ xuất hiện tại đây',emptyDescription:'Mở bài trên Spark rồi quét để bắt đầu.',openExercise:'BÀI ĐANG MỞ',copy:'Sao chép',solve:'Giải bài',apply:'Điền đáp án đã chọn',reviewTitle:'Trước khi nộp',reviewText:'Kiểm tra đáp án trên Spark. Nhấn Xong & tiếp để nộp trực tiếp.',submitNext:'Xong & tiếp',submitHint:'Chỉ chuyển bài khi nút nộp đổi trạng thái và có đúng một nút Next khả dụng.',privacyFooter:'Đáp án QTI xử lý trên máy; chỉ câu chưa khớp mới gửi API.',question:'Câu',answered:'Đã có đáp án',kindDropdown:'CHỌN ĐÁP ÁN',kindText:'ĐIỀN TỪ',kindOrder:'SẮP XẾP',kindWordPool:'GHÉP CỤM TỪ',kindCorrection:'SỬA LỖI',kindManual:'NỘI DUNG',kindOther:'BÀI TẬP',optionsLabel:'Lựa chọn',answer:'Đáp án',chooseAnswer:'Chọn đáp án',answerPlaceholder:'Giải hoặc tự nhập',manualOnly:'Cần thao tác thủ công trên Spark.',noAnswer:'Chưa có đáp án.',notAutoFill:'Dạng này chưa hỗ trợ tự điền.',compareAnswer:'So sánh',yourChoice:'Bạn chọn',rules:'Quy tắc',choiceSelected:'Đã chọn sau khi so sánh.',manuallyEdited:'Đã sửa thủ công.',chooseAlternative:'Chọn đáp án này, hãy kiểm tra trước khi điền',count:'Đã nhận diện {n} ô · frame {frame}',scanning:'Đang tìm bài trong các iframe…',needSpark:'Hãy mở bài trên learn.eltngl.com trước.',noExercise:'Không tìm thấy bài. Chờ tải xong rồi thử quét lại.',readReady:'Đã đọc bài. Chọn Giải & điền để tiếp tục.',solving:'Đang phân tích bài…',solveFailed:'Không gọi được bộ giải.',readyCount:'{mode}: Có {n}/{total} đáp án để kiểm tra.',notReady:'Chưa có đáp án đủ tin cậy.',filling:'Đang điền đáp án…',fillFailed:'Không thể gửi yêu cầu điền.',fillReport:'Xác nhận {filled} · thủ công {manual} · chưa chắc {uncertain} · bỏ qua {skipped}',fillDone:'Đã thao tác {n} đáp án. Kiểm tra trước khi nộp.',copied:'Đã sao chép câu hỏi và đáp án.',copyFailed:'Không sao chép được: {error}',missing:'[trống]',alternatives:'Phương án',submitAsk:'Nộp đáp án trên Spark? Thao tác có thể ảnh hưởng điểm số. Chỉ tiếp tục sau khi kiểm tra toàn bộ.',submitCheck:'Đang kiểm tra nút nộp bài của Spark…',submitBlocked:'Dừng nộp: {reason}',submitDone:'Đã kiểm tra đáp án. {detail}',submitNextDone:'Spark đã vô hiệu hóa nút nộp; đã yêu cầu mở bài tiếp. Chưa xác minh độc lập điểm đã được lưu.',submitNoNext:'Spark đã vô hiệu hóa nút nộp. Chưa xác minh độc lập điểm đã được lưu vào sổ điểm.',submitWarning:'Spark chưa xác nhận đã nộp; không nhấn nút tiếp.',autoUnavailable:'Cần đầy đủ đáp án và xác nhận trước khi nộp.',autoNotApplied:'Hãy điền và xác nhận toàn bộ đáp án trước.',autoUnsupported:'Có dạng bài chưa thể tự điền.',
    sidebarCustomize:'TÙY CHỈNH',navGeneral:'Tổng quan',navProviders:'Kết nối AI',navPrivacy:'Riêng tư',localSettings:'Lưu trên trình duyệt này',topbar:'studymate / CÀI ĐẶT',introKicker:'CÁ NHÂN HÓA',introTitle:'Theo cách của bạn.',introDescription:'Không gian nhẹ nhàng để chọn AI, ngôn ngữ, giao diện và cách nộp bài.',appearanceKicker:'01 / GIAO DIỆN',appearanceTitle:'Ngôn ngữ & giao diện',appearanceDescription:'Chọn ngôn ngữ và màu sắc phù hợp.',language:'Ngôn ngữ hiển thị',languageHelp:'Tiếng Anh là mặc định khi cài mới.',theme:'Chế độ hiển thị',systemTheme:'Theo hệ thống',lightTheme:'Sáng',darkTheme:'Tối',modeKicker:'02 / LỜI GIẢI',modeTitle:'Cách giải bài',modeDescription:'Chọn công cụ để giải bài tập.',oneAI:'Một AI',oneAIDesc:'Dùng cấu hình API chính.',compareAI:'So sánh AI',compareAIDesc:'Đối chiếu nhiều mô hình.',oldRules:'Quy tắc cũ',oldRulesDesc:'Không API; phạm vi hẹp.',primaryProfile:'API chính',primaryHelp:'Dùng trong chế độ Một AI.',compareNote:'So sánh gọi những API được bật và có thể phát sinh phí. Hãy kiểm tra bất đồng.',offlineNote:'Bộ quy tắc hiện tại chỉ giữ lại để tương thích.',automationKicker:'03 / QUY TRÌNH',automationTitle:'Điều khiển nộp bài',automationDescription:'Chỉ nộp khi bạn chủ động yêu cầu.',nextToggleTitle:'Chuyển sang bài tiếp',nextToggleDesc:'Chỉ chuyển bài khi Spark đã đổi trạng thái nút nộp và có đúng một nút Next khả dụng.',autoSafety:'Nộp bài luôn cần xác nhận và mọi đáp án đã điền được kiểm tra. Ưu tiên Submit to Gradebook, dự phòng Check Answers; nút bị vô hiệu hóa chưa chứng minh điểm đã lưu.',providersKicker:'04 / KẾT NỐI',providersTitle:'Nhà cung cấp AI',providersDescription:'Quản lý endpoint, khóa và model riêng.',existingAPIs:'Cấu hình API',chooseEdit:'Chọn để chỉnh sửa',addProvider:'Thêm nhà cung cấp',add:'Thêm',selectedConfig:'CẤU HÌNH ĐÃ CHỌN',editAPI:'Chỉnh sửa API',remove:'Xóa',profileName:'Tên hiển thị',profileNameExample:'VD: Gemini · nhanh',providerLabel:'Nhà cung cấp',modelID:'Model ID',modelHelp:'Model được hỗ trợ',endpoint:'Địa chỉ API',endpointExample:'https://example.com/v1/chat/completions',endpointHelp:'Endpoint Chat Completions tương thích OpenAI.',apiKey:'API key',keyOptional:'không cần khi dùng Ollama local',enterKey:'Nhập API key',show:'Hiện',hide:'Ẩn',compareToggle:'Tham gia so sánh',compareToggleDesc:'Dùng khi bật So sánh AI.',advanced:'Tùy chọn nâng cao',responseFormat:'Định dạng phản hồi',responseHelp:'Nếu server từ chối response_format, dùng Prompt only. Chưa hỗ trợ Anthropic native.',privacyKicker:'05 / RIÊNG TƯ',privacyTitle:'Kiểm soát dữ liệu',privacyDescription:'Chọn nơi gửi nội dung bài tập.',privacyTitle1:'Chỉ gửi nội dung bài tập',privacyText1:'API nhận câu hỏi và lựa chọn, không gửi cookie, token Spark hoặc URL bài học.',privacyTitle2:'Khóa lưu trong Chrome',privacyText2:'Khóa lưu trong chrome.storage.local, không đồng bộ lên GitHub. Đây không phải kho lưu khóa tuyệt đối.',privacyTitle3:'Nộp bài có chủ đích',privacyText3:'Extension chỉ nộp khi nhấn nút và xác nhận. Chỉ dùng endpoint bạn tin tưởng.',saved:'Đã lưu',dirty:'Có thay đổi chưa lưu',current:'Cấu hình hiện tại',saveHelp:'Lưu và cấp quyền cho API.',save:'Lưu thay đổi',maxProfiles:'Tối đa 8 cấu hình.',noProfiles:'Chưa có API. Hãy thêm nhà cung cấp.',unnamed:'API chưa đặt tên',compareOn:'đã bật so sánh',compareOff:'tắt so sánh',primary:'CHÍNH',editProfile:'Chỉnh sửa {name}',deleteAsk:'Xóa “{name}” khỏi danh sách? Nhấn Lưu để xác nhận.',providerChanged:'Đã đổi nhà cung cấp. Nhập khóa mới.',serverChanged:'Đã đổi máy chủ; khóa cũ được xóa.',savedProfiles:'Đã lưu {n} cấu hình. Chế độ: {mode}.',loadFailed:'Không đọc được cài đặt: {error}',noAPISelected:'Chưa chọn API.',compareNeedsTwo:'Cần ít nhất 2 API đang bật.',permissionsDenied:'Chưa cấp quyền endpoint; chưa lưu.',submitControlMissing:'Không tìm thấy nút Nộp vào sổ điểm hoặc Kiểm tra đáp án khả dụng duy nhất.',submitAlready:'Bài có thể đã được nộp.',submitUnverified:'Chưa xác nhận đủ đáp án trên trang.',submitChanged:'Bài đã thay đổi; quét và điền lại.',submitClicked:'Đã nhấn nút nộp, nhưng Spark chưa đổi trạng thái. Hãy kiểm tra trước khi thử lại.',nextControlMissing:'Không xác định được nút Tiếp.',submitConfirmed:'Spark cho thấy trạng thái kiểm tra đã đổi.'
  };
  const zhCN = {
    kindAudioRecording:'口语录音',recordOnSpark:'请使用 Spark 上的录音按钮录制回答。',
    qtiFirstShort:'QTI 优先',qtiNoApi:'无需 AI 请求。',qtiFirstNotice:'先检查题目数据中的 QTI 标准答案，再使用以下备用方案。',qtiLabel:'已验证 QTI',qtiMixed:'QTI + 备用解法',qtiExplanation:'答案已与题目数据中的标准答案匹配。提交前请检查。',
    copyPrompt:'复制完整练习',copyPromptHint:'复制当前页面的完整题目、说明和选项。',copiedPrompt:'已复制完整练习。',navAnswers:'解答',appSubtitle:'学习助手',settings:'设置',setup:'偏好设置',general:'常规',providers:'AI 服务商',privacy:'隐私',study:'学习工作区',ready:'准备就绪',singleMode:'单个 AI',compareMode:'比较 AI',offlineMode:'规则模式',heroTitle:'一次专注一道题。',heroDetail:'读取题目、检查答案，再填入 Spark。',scan:'扫描题目',solveFill:'解答',stepRead:'读取',stepSolve:'解答',stepFill:'填写',statusStarting:'正在准备…',emptyTitle:'题目将在这里显示',emptyDescription:'在 Spark 打开作业，然后点击扫描。',openExercise:'当前练习',copy:'复制',solve:'解答',apply:'填写所选答案',reviewTitle:'提交之前',reviewText:'请先在 Spark 检查答案。点击按钮即可提交。',submitNext:'完成并继续',submitHint:'仅在 Spark 确认可用时前往下一题。',privacyFooter:'API 请求发送到您配置的服务商。',question:'第',answered:'已作答',kindDropdown:'选择答案',kindText:'填空',kindOrder:'排序',kindWordPool:'短语配对',kindCorrection:'改错',kindManual:'内容',kindOther:'练习',optionsLabel:'选项',answer:'答案',chooseAnswer:'选择答案',answerPlaceholder:'解答或自行输入',manualOnly:'需要在 Spark 手动操作。',noAnswer:'暂无答案。',notAutoFill:'此题型暂不支持自动填写。',compareAnswer:'比较',yourChoice:'您的选择',rules:'规则',choiceSelected:'已根据比较结果选择。',manuallyEdited:'已手动修改。',chooseAlternative:'选择此答案；填写前请检查',count:'识别 {n} 个项目 · frame {frame}',scanning:'正在扫描各个框架…',needSpark:'请先打开 learn.eltngl.com 上的练习。',noExercise:'未找到练习。请等待加载后重试。',readReady:'已找到练习。点击解答并填写继续。',solving:'正在生成答案…',solveFailed:'无法运行解题器。',readyCount:'{mode}：{n}/{total} 个答案可供检查。',notReady:'没有可信的可填写答案。',filling:'正在填写答案…',fillFailed:'无法发送填写请求。',fillReport:'已确认 {filled} · 手动 {manual} · 待确认 {uncertain} · 跳过 {skipped}',fillDone:'已处理 {n} 个答案。提交前请检查。',copied:'已复制题目与答案。',copyFailed:'复制失败：{error}',missing:'[空]',alternatives:'其他答案',submitAsk:'确定在 Spark 提交答案吗？这可能影响分数。请先确认所有答案。',submitCheck:'正在检查提交条件…',submitBlocked:'已暂停提交：{reason}',submitDone:'答案已检查。{detail}',submitNextDone:'Spark 提交按钮已停用；已请求打开下一题，但未独立确认成绩已保存。',submitNoNext:'Spark 提交按钮已停用，但未独立确认成绩已保存。',submitWarning:'Spark 未确认提交，因此未尝试下一题。',autoUnavailable:'请先完成并确认全部答案。',autoNotApplied:'请先填写并验证全部答案。',autoUnsupported:'部分题型暂不支持自动填写。',
    sidebarCustomize:'自定义',navGeneral:'常规',navProviders:'AI 连接',navPrivacy:'隐私',localSettings:'存储在本浏览器',topbar:'studymate / 设置',introKicker:'个性化',introTitle:'按您的方式。',introDescription:'轻松配置 AI、语言、外观和提交方式。',appearanceKicker:'01 / 外观',appearanceTitle:'语言与外观',appearanceDescription:'选择适合您的语言和配色。',language:'显示语言',languageHelp:'全新安装默认使用英语。',theme:'外观模式',systemTheme:'跟随系统',lightTheme:'浅色',darkTheme:'深色',modeKicker:'02 / 解答',modeTitle:'解答方式',modeDescription:'选择用于解题的引擎。',oneAI:'单个 AI',oneAIDesc:'使用主要 API 配置。',compareAI:'比较 AI',compareAIDesc:'比较多个模型的答案。',oldRules:'旧版规则',oldRulesDesc:'无需 API，覆盖有限。',primaryProfile:'主要 API 配置',primaryHelp:'用于单个 AI 模式。',compareNote:'比较模式会调用已启用的 API，可能产生费用；请检查分歧。',offlineNote:'现有离线规则仅为兼容而保留。',automationKicker:'03 / 工作流程',automationTitle:'提交控制',automationDescription:'仅在您主动要求时提交。',nextToggleTitle:'进入下一练习',nextToggleDesc:'检查后，仅在 Spark 提供明确可用的下一步按钮时点击。',autoSafety:'提交需明确确认并验证所有答案。优先使用 Submit to Gradebook，否则使用 Check Answers；按钮停用不代表分数已保存。',providersKicker:'04 / 连接',providersTitle:'AI 服务商',providersDescription:'分别保存端点、密钥和模型。',existingAPIs:'API 配置',chooseEdit:'选择并编辑',addProvider:'添加服务商',add:'添加',selectedConfig:'当前配置',editAPI:'编辑连接',remove:'删除',profileName:'显示名称',profileNameExample:'例如：Gemini · 快速',providerLabel:'服务商',modelID:'模型 ID',modelHelp:'服务商支持的模型',endpoint:'API 端点',endpointExample:'https://example.com/v1/chat/completions',endpointHelp:'兼容 OpenAI 的 Chat Completions 端点。',apiKey:'API 密钥',keyOptional:'本地 Ollama 无需密钥',enterKey:'输入 API 密钥',show:'显示',hide:'隐藏',compareToggle:'参与比较',compareToggleDesc:'在比较 AI 模式下使用此模型。',advanced:'高级选项',responseFormat:'响应格式',responseHelp:'若服务器不支持 response_format，请使用 Prompt only。暂不支持 Anthropic 原生 API。',privacyKicker:'05 / 隐私',privacyTitle:'您的数据，由您掌控',privacyDescription:'决定练习内容发送至何处。',privacyTitle1:'仅发送练习内容',privacyText1:'API 仅接收题目和选项，不发送 Spark cookie、登录令牌或作业链接。',privacyTitle2:'密钥保存在 Chrome',privacyText2:'密钥位于 chrome.storage.local，不会同步至 GitHub；设备受侵害时并非安全保险箱。',privacyTitle3:'提交需主动点击',privacyText3:'扩展仅在点击按钮并确认后提交。请信任自定义端点。',saved:'设置已保存',dirty:'有未保存的更改',current:'当前设置',saveHelp:'保存并授权 API 端点。',save:'保存更改',maxProfiles:'最多 8 个配置。',noProfiles:'尚无 API 配置。请添加服务商。',unnamed:'未命名 API',compareOn:'已启用比较',compareOff:'未启用比较',primary:'主要',editProfile:'编辑 {name}',deleteAsk:'从列表中删除“{name}”？保存后生效。',providerChanged:'服务商已更改，请输入新密钥。',serverChanged:'API 服务器已变更，旧密钥已清除。',savedProfiles:'已保存 {n} 个配置。模式：{mode}。',loadFailed:'无法读取设置：{error}',noAPISelected:'请为当前模式选择 API。',compareNeedsTwo:'比较模式至少需要两个启用的配置。',permissionsDenied:'未授权端点，设置未保存。',submitControlMissing:'未找到唯一可用的提交成绩或检查答案按钮。',submitAlready:'本练习可能已提交。',submitUnverified:'未验证页面上的全部答案。',submitChanged:'题目已变化，请重新扫描和填写。',submitClicked:'已点击提交按钮，但未观察到可靠的状态变化。请先检查 Spark。',nextControlMissing:'没有可靠的下一题按钮。',submitConfirmed:'Spark 的检查状态已改变。'
  };
  const zhTW = {
    kindAudioRecording:'口說錄音',recordOnSpark:'請使用 Spark 上的錄音按鈕錄製回答。',
    qtiFirstShort:'QTI 優先',qtiNoApi:'無需 AI 請求。',qtiFirstNotice:'先檢查題目資料中的 QTI 標準答案，再使用以下備用方案。',qtiLabel:'已驗證 QTI',qtiMixed:'QTI + 備用解法',qtiExplanation:'答案已與題目資料中的標準答案比對。提交前請檢查。',
    ...zhCN,
    copyPrompt:'複製完整練習',copyPromptHint:'複製目前頁面的完整題目、說明與選項。',copiedPrompt:'已複製完整練習。',navAnswers:'解答',privacyFooter:'API 請求只會傳送至您設定的服務商。',appSubtitle:'學習助手',settings:'設定',setup:'偏好設定',general:'一般',providers:'AI 供應商',privacy:'隱私',study:'學習工作區',ready:'準備就緒',singleMode:'單一 AI',compareMode:'比較 AI',offlineMode:'規則模式',heroTitle:'一次專注一道題。',heroDetail:'讀取題目、檢查答案，再填入 Spark。',scan:'掃描題目',solveFill:'解答',stepRead:'讀取',stepSolve:'解答',stepFill:'填寫',statusStarting:'正在準備…',emptyTitle:'題目會顯示在這裡',emptyDescription:'在 Spark 開啟作業，然後按掃描。',openExercise:'目前練習',copy:'複製',solve:'解答',apply:'填入選取的答案',reviewTitle:'提交之前',reviewText:'請先在 Spark 檢查答案。點擊按鈕即可提交。',submitNext:'完成並繼續',submitHint:'僅在 Spark 確認可用時前往下一題。',question:'第',answered:'已作答',kindDropdown:'選擇答案',kindText:'填空',kindOrder:'排序',kindWordPool:'詞組配對',kindCorrection:'改錯',kindManual:'內容',kindOther:'練習',optionsLabel:'選項',answer:'答案',chooseAnswer:'選擇答案',answerPlaceholder:'解答或自行輸入',manualOnly:'需要在 Spark 手動操作。',noAnswer:'尚無答案。',notAutoFill:'此題型暫不支援自動填寫。',compareAnswer:'比較',yourChoice:'您的選擇',rules:'規則',choiceSelected:'已根據比較結果選擇。',manuallyEdited:'已手動修改。',chooseAlternative:'選擇此答案；填寫前請檢查',count:'辨識 {n} 個項目 · frame {frame}',scanning:'正在掃描各個框架…',needSpark:'請先開啟 learn.eltngl.com 上的練習。',noExercise:'找不到練習。請等待載入後重試。',readReady:'已找到練習。點選解答並填寫繼續。',solving:'正在產生答案…',solveFailed:'無法執行解題器。',readyCount:'{mode}：{n}/{total} 個答案可供檢查。',notReady:'沒有可信的答案可填入。',filling:'正在填入答案…',fillFailed:'無法傳送填入請求。',fillReport:'已確認 {filled} · 手動 {manual} · 待確認 {uncertain} · 略過 {skipped}',fillDone:'已處理 {n} 個答案。提交前請檢查。',copied:'已複製題目與答案。',copyFailed:'複製失敗：{error}',missing:'[空白]',alternatives:'其他答案',submitAsk:'確定在 Spark 提交答案嗎？這可能影響分數。請先確認所有答案。',submitCheck:'正在檢查提交條件…',submitBlocked:'已暫停提交：{reason}',submitDone:'答案已檢查。{detail}',submitNextDone:'Spark 提交按鈕已停用；已要求開啟下一題，但未獨立確認成績已儲存。',submitNoNext:'Spark 提交按鈕已停用，但未獨立確認成績已儲存。',submitWarning:'Spark 未確認提交，因此未嘗試下一題。',autoUnavailable:'請先完成並確認所有答案。',autoNotApplied:'請先填入並驗證所有答案。',autoUnsupported:'部分題型暫不支援自動填寫。',sidebarCustomize:'自訂',navGeneral:'一般',navProviders:'AI 連線',navPrivacy:'隱私',localSettings:'儲存在此瀏覽器',topbar:'studymate / 設定',introKicker:'個人化',introTitle:'按照您的方式。',introDescription:'輕鬆設定 AI、語言、外觀及提交方式。',appearanceKicker:'01 / 外觀',appearanceTitle:'語言與外觀',appearanceDescription:'選擇適合您的語言與配色。',language:'顯示語言',languageHelp:'全新安裝預設使用英文。',theme:'外觀模式',systemTheme:'跟隨系統',lightTheme:'淺色',darkTheme:'深色',modeKicker:'02 / 解答',modeTitle:'解答方式',modeDescription:'選擇用於解題的引擎。',oneAI:'單一 AI',oneAIDesc:'使用主要 API 設定。',compareAI:'比較 AI',compareAIDesc:'比較多個模型的答案。',oldRules:'舊版規則',oldRulesDesc:'無須 API，涵蓋有限。',primaryProfile:'主要 API 設定',primaryHelp:'用於單一 AI 模式。',compareNote:'比較模式會呼叫已啟用的 API，可能產生費用；請檢查不同答案。',offlineNote:'現有離線規則僅為相容而保留。',automationKicker:'03 / 工作流程',automationTitle:'提交控制',automationDescription:'僅在您主動要求時提交。',nextToggleTitle:'前往下一練習',nextToggleDesc:'檢查後，僅在 Spark 提供明確可用的下一步按鈕時點選。',autoSafety:'提交必須明確確認並驗證全部答案。優先使用 Submit to Gradebook，否則使用 Check Answers；按鈕停用不代表成績已儲存。',providersKicker:'04 / 連線',providersTitle:'AI 供應商',providersDescription:'分別儲存端點、金鑰和模型。',existingAPIs:'API 設定',chooseEdit:'選擇並編輯',addProvider:'新增供應商',add:'新增',selectedConfig:'目前設定',editAPI:'編輯連線',remove:'刪除',profileName:'顯示名稱',profileNameExample:'例如：Gemini · 快速',providerLabel:'供應商',modelID:'模型 ID',modelHelp:'供應商支援的模型',endpoint:'API 端點',endpointExample:'https://example.com/v1/chat/completions',endpointHelp:'相容 OpenAI 的 Chat Completions 端點。',apiKey:'API 金鑰',keyOptional:'本機 Ollama 無須金鑰',enterKey:'輸入 API 金鑰',show:'顯示',hide:'隱藏',compareToggle:'參與比較',compareToggleDesc:'比較 AI 模式將使用此模型。',advanced:'進階選項',responseFormat:'回應格式',responseHelp:'如果伺服器不支援 response_format，請用 Prompt only。目前不支援 Anthropic 原生 API。',privacyKicker:'05 / 隱私',privacyTitle:'您的資料，由您掌控',privacyDescription:'選擇練習內容傳送至何處。',privacyTitle1:'只傳送練習內容',privacyText1:'API 僅接收題目及選項，不會傳送 Spark cookie、登入權杖或作業連結。',privacyTitle2:'金鑰儲存在 Chrome',privacyText2:'金鑰位於 chrome.storage.local，不會同步至 GitHub；裝置遭入侵時並非保險庫。',privacyTitle3:'提交需主動點選',privacyText3:'擴充功能僅會在按下按鈕並確認後提交。請信任自訂端點。',saved:'設定已儲存',dirty:'有未儲存的變更',current:'目前設定',saveHelp:'儲存並授權 API 端點。',save:'儲存變更',maxProfiles:'最多 8 個設定。',noProfiles:'尚無 API 設定。請新增供應商。',unnamed:'未命名 API',compareOn:'已啟用比較',compareOff:'未啟用比較',primary:'主要',editProfile:'編輯 {name}',deleteAsk:'從清單中移除「{name}」？儲存後生效。',providerChanged:'供應商已變更，請輸入新金鑰。',serverChanged:'API 伺服器已變更，舊金鑰已清除。',savedProfiles:'已儲存 {n} 個設定。模式：{mode}。',loadFailed:'無法讀取設定：{error}',noAPISelected:'請為目前模式選擇 API。',compareNeedsTwo:'比較模式至少需要兩個已啟用設定。',permissionsDenied:'未授權端點，設定未儲存。',submitControlMissing:'找不到唯一可用的提交成績或檢查答案按鈕。',submitAlready:'本練習可能已提交。',submitUnverified:'未驗證頁面上的所有答案。',submitChanged:'題目已變更，請重新掃描並填入。',submitClicked:'已點選提交按鈕，但尚未看到可靠的狀態變化。請先檢查 Spark。',nextControlMissing:'沒有可靠的下一題按鈕。',submitConfirmed:'Spark 的檢查狀態已改變。'
  };

  const appearanceCopy={
    en:{navAtmosphere:'Color studio',colorKicker:'MAKE IT YOURS',colorTitle:'Your own atmosphere',colorDescription:'Choose an accent color, then adjust the background intensity.',colorPresets:'COLOR STORIES',colorCustom:'Custom color',colorWheel:'Hue ring',colorHex:'Hex color',colorNative:'System color picker',colorIntensity:'Background intensity',colorPreview:'LIVE PREVIEW',colorPreviewTitle:'Ready when you are.',colorPreviewDescription:'A quieter space for your next answer.',colorPreviewAction:'Solve exercise',colorReset:'Restore default',colorSaveNote:'Preview changes here. Save to apply the new background in the popup.',colorCurrent:'Selected background',colorFineTune:'FINE TUNE',colorWheelHelp:'Click the ring or use arrow keys to choose a hue.',colorColorNames:'Glacier · Sage · Lilac · Blush · Apricot · Butter · Mint · Dusk · Silver'},
    vi:{navAtmosphere:'Xưởng màu',colorKicker:'THEO CÁCH CỦA BẠN',colorTitle:'Một không gian mang dấu ấn riêng',colorDescription:'Chọn màu nhấn, rồi điều chỉnh cường độ nền.',colorPresets:'BẢNG MÀU',colorCustom:'Màu tùy chỉnh',colorWheel:'Vòng chọn sắc độ',colorHex:'Mã màu HEX',colorNative:'Bảng màu hệ thống',colorIntensity:'Cường độ nền',colorPreview:'XEM TRƯỚC',colorPreviewTitle:'Sẵn sàng khi bạn cần.',colorPreviewDescription:'Không gian yên tĩnh hơn cho câu trả lời tiếp theo.',colorPreviewAction:'Giải bài tập',colorReset:'Khôi phục mặc định',colorSaveNote:'Xem trước tại đây. Lưu để áp dụng màu nền mới cho popup.',colorCurrent:'Màu nền đang chọn',colorFineTune:'TINH CHỈNH',colorWheelHelp:'Nhấp vòng màu hoặc dùng các phím mũi tên để đổi sắc độ.'},
    'zh-CN':{navAtmosphere:'色彩工作室',colorKicker:'专属于你',colorTitle:'你的专属氛围',colorDescription:'选择强调色，再调整背景强度。',colorPresets:'主题颜色',colorCustom:'自定义颜色',colorWheel:'色相环',colorHex:'HEX 色值',colorNative:'系统选色器',colorIntensity:'背景强度',colorPreview:'实时预览',colorPreviewTitle:'随时准备开始。',colorPreviewDescription:'让下一道题拥有更舒适的空间。',colorPreviewAction:'解答练习',colorReset:'恢复默认',colorSaveNote:'可即时预览，保存后应用于弹窗。',colorCurrent:'当前背景色',colorFineTune:'精细调整',colorWheelHelp:'点击色环或使用方向键更改色相。'},
    'zh-TW':{navAtmosphere:'色彩工作室',colorKicker:'專屬於你',colorTitle:'你的專屬氛圍',colorDescription:'選擇強調色，再調整背景強度。',colorPresets:'主題顏色',colorCustom:'自訂顏色',colorWheel:'色相環',colorHex:'HEX 色碼',colorNative:'系統選色器',colorIntensity:'背景強度',colorPreview:'即時預覽',colorPreviewTitle:'隨時準備開始。',colorPreviewDescription:'讓下一道題擁有更舒適的空間。',colorPreviewAction:'解答練習',colorReset:'恢復預設',colorSaveNote:'可即時預覽，儲存後套用至彈出視窗。',colorCurrent:'目前背景色',colorFineTune:'精細調整',colorWheelHelp:'點選色環或使用方向鍵更改色相。'}
  };
  const styleCopy={"en":{"visualStyle":"Visual style","styleHelp":"Preview instantly. Your style is saved automatically.","styleGlass":"Ventrix","styleGlassDescription":"Centered type, a violet horizon.","styleEditorial":"Chainsaw Editorial","styleEditorialDescription":"Serif headlines. Black and red framing.","styleSignal":"Cognify","styleSignalDescription":"Precise controls. Cyan instrumentation.","stylePaper":"InsightOS","stylePaperDescription":"Dark modules. Focused lime accents.","resetAppearance":"Reset appearance","styleSaved":"Style saved","styleSaveFailed":"Style could not be saved. Try again."},"vi":{"visualStyle":"Phong cách giao diện","styleHelp":"Xem ngay. Phong cách được lưu tự động.","styleGlass":"Ventrix","styleGlassDescription":"Chữ căn giữa, ánh tím ở chân nền.","styleEditorial":"Chainsaw Editorial","styleEditorialDescription":"Tiêu đề có chân. Khung đen và đỏ.","styleSignal":"Cognify","styleSignalDescription":"Điều khiển chính xác. Điểm nhấn xanh cyan.","stylePaper":"InsightOS","stylePaperDescription":"Mảng tối. Điểm nhấn xanh chanh.","resetAppearance":"Đặt lại giao diện","styleSaved":"Đã lưu phong cách","styleSaveFailed":"Không lưu được phong cách. Hãy thử lại."},"zh-CN":{"visualStyle":"视觉风格","styleHelp":"即时预览。风格自动保存。","styleGlass":"Ventrix","styleGlassDescription":"居中排版，底部紫色光晕。","styleEditorial":"Chainsaw Editorial","styleEditorialDescription":"衬线标题，黑红结构。","styleSignal":"Cognify","styleSignalDescription":"精密控件，青色仪表风格。","stylePaper":"InsightOS","stylePaperDescription":"深色模块，荧光绿重点。","resetAppearance":"重置外观","styleSaved":"风格已保存","styleSaveFailed":"无法保存风格，请重试。"},"zh-TW":{"visualStyle":"視覺風格","styleHelp":"即時預覽。風格自動儲存。","styleGlass":"Ventrix","styleGlassDescription":"置中排版，底部紫色光暈。","styleEditorial":"Chainsaw Editorial","styleEditorialDescription":"襯線標題，黑紅結構。","styleSignal":"Cognify","styleSignalDescription":"精密控制，青色儀表風格。","stylePaper":"InsightOS","stylePaperDescription":"深色模組，螢光綠重點。","resetAppearance":"重設外觀","styleSaved":"風格已儲存","styleSaveFailed":"無法儲存風格，請重試。"}};
  // Read once per extension page; synthetic previews may not have a Chrome runtime.
  let runtimeVersion='';
  try{runtimeVersion=globalThis.chrome?.runtime?.getManifest?.()?.version||'';}catch{}
  const versionSuffix=runtimeVersion?` ${runtimeVersion}`:'';
  const sidebarVersion=runtimeVersion?` · v${runtimeVersion}`:'';
  const settingsCopy={
    en:{runtimeVersion,version:`Version${versionSuffix}`,sidebarSubtitle:`Settings${sidebarVersion}`,appearanceNote:'Style saves automatically. Save to keep mode, language and color changes.'},
    vi:{version:`Phiên bản${versionSuffix}`,sidebarSubtitle:`Cài đặt${sidebarVersion}`,appearanceNote:'Phong cách lưu tự động. Nhấn Lưu để giữ chế độ, ngôn ngữ và màu.'},
    'zh-CN':{version:`版本${versionSuffix}`,sidebarSubtitle:`设置${sidebarVersion}`,appearanceNote:'风格自动保存。模式、语言和颜色需点击保存。'},
    'zh-TW':{version:`版本${versionSuffix}`,sidebarSubtitle:`設定${sidebarVersion}`,appearanceNote:'風格自動儲存。模式、語言和顏色需點選儲存。'}
  };
  const settingsLifecycleCopy={
    en:{settingsSaveFailed:'Settings could not be saved. Your changes remain unsaved. Try again.',appearanceResetFailed:'Appearance reset failed. Your changes remain unsaved.',appearanceResetSaved:'Appearance reset saved.',settingsCleanupPending:'Older configuration cleanup is pending. Your saved settings are safe; retry Save to finish.',savedEarlierEdits:'The earlier changes were saved. Newer edits are still unsaved.',settingsLoading:'Loading settings…',settingsLoadFailed:'Settings could not be loaded. Your saved configuration is unchanged. Retry to continue.',retrySettings:'Retry loading settings'},
    vi:{settingsSaveFailed:'Không lưu được cài đặt. Các thay đổi vẫn chưa được lưu. Hãy thử lại.',appearanceResetFailed:'Đặt lại giao diện thất bại. Các thay đổi của bạn chưa được lưu.',appearanceResetSaved:'Đã lưu giao diện đặt lại.',settingsCleanupPending:'Chưa dọn được cấu hình cũ. Cài đặt đã lưu vẫn an toàn; nhấn Lưu để thử lại.',savedEarlierEdits:'Đã lưu thay đổi trước đó. Các chỉnh sửa mới vẫn chưa được lưu.',settingsLoading:'Đang tải cài đặt…',settingsLoadFailed:'Không tải được cài đặt. Cấu hình đã lưu vẫn được giữ nguyên. Hãy thử lại.',retrySettings:'Thử tải lại cài đặt'},
    'zh-CN':{settingsSaveFailed:'无法保存设置。您的更改尚未保存，请重试。',appearanceResetFailed:'重置外观失败。您的更改尚未保存。',appearanceResetSaved:'外观重置已保存。',settingsCleanupPending:'旧配置清理尚未完成。已保存的设置仍然安全；请再次保存以重试。',savedEarlierEdits:'先前的更改已保存，较新的编辑尚未保存。',settingsLoading:'正在加载设置…',settingsLoadFailed:'无法加载设置。已保存的配置未更改。请重试。',retrySettings:'重新加载设置'},
    'zh-TW':{settingsSaveFailed:'無法儲存設定。您的變更尚未儲存，請重試。',appearanceResetFailed:'重設外觀失敗。您的變更尚未儲存。',appearanceResetSaved:'外觀重設已儲存。',settingsCleanupPending:'舊組態清理尚未完成。已儲存的設定仍然安全；請再次儲存以重試。',savedEarlierEdits:'先前的變更已儲存，較新的編輯尚未儲存。',settingsLoading:'正在載入設定…',settingsLoadFailed:'無法載入設定。已儲存的組態未變更。請重試。',retrySettings:'重新載入設定'}
  };
  const settingsConflictCopy={
    en:{settingsConflict:'Changed in another window: {groups}. Nothing was saved. Reload the conflicting settings to review them; your other edits will stay.',reloadSettings:'Reload conflicting settings',settingsReloadConfirm:'Discard your edits to {groups} and load their latest saved values? Other unsaved changes will stay.',settingsReloaded:'Conflicting settings reloaded.',settingsReloadChanged:'Edits made during reload were kept. Reload again to resolve the remaining conflict.',settingsReloadFailed:'Settings could not be reloaded. Your edits are unchanged. Try again.',settingsUnavailable:'Saving is unavailable because changes cannot be coordinated safely. Your edits remain unsaved. Reopen Settings in an updated browser and try again.',settingsOtherEdits:'Other changes remain unsaved.',settingsNoChanges:'No changes to save.'},
    vi:{settingsConflict:'Đã thay đổi trong cửa sổ khác: {groups}. Chưa có gì được lưu. Tải lại phần xung đột để xem; các chỉnh sửa khác vẫn được giữ.',reloadSettings:'Tải lại phần xung đột',settingsReloadConfirm:'Bỏ chỉnh sửa ở phần {groups} và tải giá trị đã lưu mới nhất? Các thay đổi chưa lưu khác vẫn được giữ.',settingsReloaded:'Đã tải lại phần cài đặt bị xung đột.',settingsReloadChanged:'Đã giữ các chỉnh sửa trong lúc tải lại. Hãy tải lại lần nữa để xử lý xung đột còn lại.',settingsReloadFailed:'Không tải lại được cài đặt. Các chỉnh sửa vẫn nguyên vẹn. Hãy thử lại.',settingsUnavailable:'Chưa thể lưu vì không điều phối được thay đổi an toàn. Các chỉnh sửa chưa được lưu. Hãy mở lại Cài đặt trên trình duyệt đã cập nhật và thử lại.',settingsOtherEdits:'Các thay đổi khác vẫn chưa được lưu.',settingsNoChanges:'Không có thay đổi cần lưu.'},
    'zh-CN':{settingsConflict:'这些设置已在其他窗口中更改：{groups}。本次未保存。请重新加载冲突的设置以查看；其他编辑将保留。',reloadSettings:'重新加载冲突设置',settingsReloadConfirm:'放弃“{groups}”中的编辑，并加载其最新保存值？其他未保存的更改将保留。',settingsReloaded:'已重新加载冲突设置。',settingsReloadChanged:'加载期间的编辑已保留。请再次加载以解决剩余冲突。',settingsReloadFailed:'无法重新加载设置。您的编辑未更改，请重试。',settingsUnavailable:'无法安全协调更改，暂时不能保存。您的编辑尚未保存。请在更新的浏览器中重新打开设置后重试。',settingsOtherEdits:'其他更改尚未保存。',settingsNoChanges:'没有需要保存的更改。'},
    'zh-TW':{settingsConflict:'這些設定已在其他視窗中變更：{groups}。本次未儲存。請重新載入衝突的設定以查看；其他編輯將保留。',reloadSettings:'重新載入衝突設定',settingsReloadConfirm:'放棄「{groups}」中的編輯，並載入其最新儲存值？其他未儲存的變更將保留。',settingsReloaded:'已重新載入衝突設定。',settingsReloadChanged:'載入期間的編輯已保留。請再次載入以解決剩餘衝突。',settingsReloadFailed:'無法重新載入設定。您的編輯未變更，請重試。',settingsUnavailable:'無法安全協調變更，暫時不能儲存。您的編輯尚未儲存。請在更新的瀏覽器中重新開啟設定後重試。',settingsOtherEdits:'其他變更尚未儲存。',settingsNoChanges:'沒有需要儲存的變更。'}
  };
  const connectionCopy={
    en:{connectionTesting:'Connecting…',connectionConnected:'Connected',connectionFailed:'Connection failed. Check the profile and try again.'},
    vi:{connectionTesting:'Đang kết nối…',connectionConnected:'Đã kết nối',connectionFailed:'Kết nối thất bại. Hãy kiểm tra hồ sơ và thử lại.'},
    'zh-CN':{connectionTesting:'正在连接…',connectionConnected:'已连接',connectionFailed:'连接失败。请检查配置并重试。'},
    'zh-TW':{connectionTesting:'正在連線…',connectionConnected:'已連線',connectionFailed:'連線失敗。請檢查設定並重試。'}
  };
  const siteCopy={
    en:{siteRegistered:'Supported website — {site}',siteUnregistered:'Website not in the supported list. Scan and Solve may still work.',siteAccessUnavailable:'Page access is unavailable. Check site permissions.',siteSomeFramesUnavailable:'Some frames are inaccessible. Check site permissions.',siteScanFailed:'Scan failed in an accessible frame. See extension diagnostics.',genericSubmitUnsupported:'Submission is not available for this adapter.',genericNavigationUnsupported:'Automatic navigation is not available for this adapter.'},
    vi:{siteRegistered:'Trang web được hỗ trợ — {site}',siteUnregistered:'Trang web chưa có trong danh sách hỗ trợ. Quét và Giải vẫn có thể hoạt động.',siteAccessUnavailable:'Không thể truy cập trang. Hãy kiểm tra quyền truy cập trang web.',siteSomeFramesUnavailable:'Không thể truy cập một số khung. Hãy kiểm tra quyền trang web.',siteScanFailed:'Không quét được một khung đã truy cập. Hãy xem chẩn đoán của tiện ích.',genericSubmitUnsupported:'Bộ điều hợp này chưa hỗ trợ nộp bài.',genericNavigationUnsupported:'Bộ điều hợp này chưa hỗ trợ tự động chuyển bài.'},
    'zh-CN':{siteRegistered:'受支持的网站 — {site}',siteUnregistered:'网站不在支持列表中。扫描和解答仍可能可用。',siteAccessUnavailable:'无法访问页面。请检查网站权限。',siteSomeFramesUnavailable:'部分框架无法访问。请检查网站权限。',siteScanFailed:'可访问的框架扫描失败。请查看扩展诊断。',genericSubmitUnsupported:'此适配器不支持提交。',genericNavigationUnsupported:'此适配器不支持自动跳转。'},
    'zh-TW':{siteRegistered:'支援的網站 — {site}',siteUnregistered:'網站不在支援清單中。掃描與解答仍可能可用。',siteAccessUnavailable:'無法存取頁面。請檢查網站權限。',siteSomeFramesUnavailable:'部分框架無法存取。請檢查網站權限。',siteScanFailed:'可存取的框架掃描失敗。請查看擴充功能診斷。',genericSubmitUnsupported:'此轉接器不支援提交。',genericNavigationUnsupported:'此轉接器不支援自動跳轉。'}
  };
  const inspectorCopy={
    en:{qtiInspectMissing:'Matched {n}/{total} responses to QTI. Open Inspector to examine the missing matches.'},
    vi:{qtiInspectMissing:'Đã ghép {n}/{total} đáp án QTI. Mở Inspector để kiểm tra các câu còn thiếu.'},
    'zh-CN':{qtiInspectMissing:'已匹配 {n}/{total} 个 QTI 答案。请打开检查器查看未匹配的题目。'},
    'zh-TW':{qtiInspectMissing:'已配對 {n}/{total} 個 QTI 答案。請開啟檢查器查看未配對的題目。'}
  };
  const baseCopy={en,vi,'zh-CN':zhCN,'zh-TW':zhTW};
  const supported=new Set(Object.keys(baseCopy));
  const providerCopy={
  "en": {
    "providersTitle": "AI connections",
    "providersDescription": "Choose a provider, connect your key and test a model. Gemini Helium has a free tier.",
    "existingAPIs": "Your connections",
    "chooseEdit": "Select to edit",
    "editAPI": "Connection settings",
    "modelHelp": "Enter a model ID",
    "modelTips": "Pick a suggestion or enter any model ID available to your account.",
    "customTip": "Enter the exact model ID and full Chat Completions URL from your provider.",
    "localTip": "Use a model installed on this computer. Local Ollama can run without a key.",
    "endpointHelp": "Check the destination before entering a key. Changing servers clears the key.",
    "testProvider": "Test connection",
    "testCost": "Sends a short test request. Provider charges may apply.",
    "keyNeeded": "Enter an API key first.",
    "modelNeeded": "Enter a model ID first.",
    "badServer": "Check the URL. It must end in /chat/completions.",
    "authFailed": "Check the API key and model access.",
    "limited": "Request limit reached. Check quota or try again later.",
    "notFound": "Check the model ID and endpoint.",
    "timedOut": "Connection timed out. Try again.",
    "offlineServer": "Cannot reach the server. Check your connection.",
    "customProvider": "Custom API",
    "formatHelp": "Use JSON Schema for structured outputs, JSON Object for JSON mode, or Prompt only if neither is supported.",
    "freeRoute": "Free models",
    "freePlan": "Free tier",
    "prototype": "Free for prototyping",
    "trialOnly": "Trial credits",
    "paidPlan": "Paid API",
    "localRun": "Local",
    "checkPlan": "Check pricing",
    "getKey": "Get API key",
    "keySteps": "Create a key, paste it below and test the connection. Select “Use as single AI” if needed, then save.",
    "routerTip": "openrouter/free chooses an available free model for each request. Limits apply.",
    "tierTip": "Free quotas depend on your plan. Check billing before testing.",
    "trialTip": "Trial credits expire. Check the balance before use.",
    "manualTip": "Use a key issued for this exact server. Check pricing before testing.",
    "activateAI": "Use as single AI",
    "activeAI": "Selected for single AI",
    "freeTest": "Testing uses one request from your free quota.",
    "localTest": "Test the local server.",
    "nvKey": "Sign in to NVIDIA Build, select Get API Key and paste the key below.",
    "cbKey": "Open API Keys in the sidebar, create a key and paste it below.",
    "pickService": "Choose a provider",
    "recommended": "Suggested",
    "allServices": "All providers",
    "useService": "Set up",
    "openService": "Open profile",
    "addAnother": "Add another connection",
    "syncModels": "Load Gemini models",
    "loadingModels": "Loading…",
    "modelsError": "Could not load models. You can still enter an ID.",
    "modelsReady": "Choose a model ID. Availability and cost depend on your project.",
    "moreModels": "Other model IDs",
    "extraSetup": "Profile and endpoint",
    "freeChoices": "Free tier"
  },
  "vi": {
    "providersTitle": "Kết nối AI",
    "providersDescription": "Chọn nhà cung cấp, nhập khóa API rồi kiểm tra kết nối. Gemini Helium có hạn mức miễn phí.",
    "existingAPIs": "Kết nối của bạn",
    "chooseEdit": "Chọn để sửa",
    "editAPI": "Thiết lập kết nối",
    "modelHelp": "Nhập mã model",
    "modelTips": "Chọn gợi ý hoặc nhập mã model mà tài khoản của bạn có quyền dùng.",
    "customTip": "Nhập mã model và URL Chat Completions đầy đủ theo tài liệu của nhà cung cấp.",
    "localTip": "Dùng tên model đã cài trên máy. Ollama chạy cục bộ có thể để trống khóa.",
    "endpointHelp": "Kiểm tra địa chỉ trước khi nhập khóa. Đổi máy chủ sẽ xóa khóa đang nhập.",
    "testProvider": "Kiểm tra kết nối",
    "testCost": "Gửi một yêu cầu thử ngắn. Nhà cung cấp có thể tính phí.",
    "keyNeeded": "Hãy nhập khóa API trước.",
    "modelNeeded": "Hãy nhập mã model trước.",
    "badServer": "Kiểm tra URL. Địa chỉ phải kết thúc bằng /chat/completions.",
    "authFailed": "Kiểm tra khóa API và quyền sử dụng model.",
    "limited": "Đã chạm giới hạn yêu cầu. Kiểm tra hạn mức hoặc thử lại sau.",
    "notFound": "Kiểm tra mã model và địa chỉ API.",
    "timedOut": "Kết nối quá thời gian chờ. Hãy thử lại.",
    "offlineServer": "Không liên lạc được với máy chủ. Hãy kiểm tra kết nối.",
    "customProvider": "API tùy chỉnh",
    "formatHelp": "Chọn JSON Schema nếu model hỗ trợ đầu ra có cấu trúc, JSON Object cho chế độ JSON, hoặc Prompt only nếu không hỗ trợ cả hai.",
    "freeRoute": "Model miễn phí",
    "freePlan": "Có hạn mức miễn phí",
    "prototype": "Miễn phí thử nghiệm",
    "trialOnly": "Tín dụng dùng thử",
    "paidPlan": "API trả phí",
    "localRun": "Chạy trên máy",
    "checkPlan": "Kiểm tra giá",
    "getKey": "Lấy khóa API",
    "keySteps": "Đăng nhập, tạo khóa rồi dán vào ô bên dưới. Kiểm tra kết nối, chọn “Dùng làm AI chính” nếu cần, rồi nhấn Lưu.",
    "routerTip": "openrouter/free tự chọn một model miễn phí khả dụng cho mỗi yêu cầu. Có giới hạn lượt dùng.",
    "tierTip": "Hạn mức miễn phí tùy tài khoản. Kiểm tra gói và phí trước khi thử.",
    "trialTip": "Tín dụng dùng thử có hạn sử dụng. Kiểm tra số dư trước khi dùng.",
    "manualTip": "Chỉ dùng khóa được cấp cho đúng máy chủ này. Kiểm tra giá trước khi thử.",
    "activateAI": "Dùng làm AI chính",
    "activeAI": "Đã chọn làm AI chính",
    "freeTest": "Kiểm tra kết nối dùng một lượt trong hạn mức miễn phí.",
    "localTest": "Kiểm tra máy chủ trên máy của bạn.",
    "nvKey": "Đăng nhập NVIDIA Build, chọn Get API Key và dán khóa vào ô bên dưới.",
    "cbKey": "Mở API Keys ở thanh bên, tạo khóa rồi dán vào ô bên dưới.",
    "pickService": "Chọn nhà cung cấp",
    "recommended": "Đề xuất",
    "allServices": "Tất cả",
    "useService": "Thiết lập",
    "openService": "Mở cấu hình",
    "addAnother": "Thêm kết nối khác",
    "syncModels": "Tải model từ Gemini",
    "loadingModels": "Đang tải…",
    "modelsError": "Không tải được danh sách. Bạn vẫn có thể nhập mã model.",
    "modelsReady": "Chọn mã model. Quyền dùng và phí tùy dự án của bạn.",
    "moreModels": "Mã model khác",
    "extraSetup": "Tên cấu hình và địa chỉ API",
    "freeChoices": "Có gói miễn phí"
  },
  "zh-CN": {
    "providersTitle": "AI 连接",
    "providersDescription": "选择服务商，输入密钥并测试连接。Gemini Helium 提供免费额度。",
    "existingAPIs": "我的连接",
    "chooseEdit": "选择以编辑",
    "editAPI": "连接设置",
    "modelHelp": "输入模型 ID",
    "modelTips": "选择建议或输入账户可用的模型 ID。",
    "customTip": "请填写服务商提供的模型 ID 和完整的 Chat Completions 地址。",
    "localTip": "使用本机已安装的模型。本地 Ollama 可留空密钥。",
    "endpointHelp": "输入密钥前请确认地址。更换服务器会清除密钥。",
    "testProvider": "测试连接",
    "testCost": "发送简短测试请求，服务商可能收费。",
    "keyNeeded": "请先输入 API 密钥。",
    "modelNeeded": "请先输入模型 ID。",
    "badServer": "请检查网址，须以 /chat/completions 结尾。",
    "authFailed": "请检查 API 密钥和模型权限。",
    "limited": "请求受限，请检查配额或稍后重试。",
    "notFound": "请检查模型 ID 和地址。",
    "timedOut": "连接超时，请重试。",
    "offlineServer": "无法访问服务器，请检查连接。",
    "customProvider": "自定义 API",
    "formatHelp": "支持结构化输出时选 JSON Schema，JSON 模式选 JSON Object，否则选 Prompt only。",
    "freeRoute": "免费模型",
    "freePlan": "免费额度",
    "prototype": "免费原型开发",
    "trialOnly": "试用额度",
    "paidPlan": "付费 API",
    "localRun": "本地",
    "checkPlan": "查看价格",
    "getKey": "获取 API 密钥",
    "keySteps": "登录并创建密钥，粘贴到下方，测试连接后保存。",
    "routerTip": "openrouter/free 会为每次请求选择可用的免费模型，有用量限制。",
    "tierTip": "免费额度取决于账户套餐，请先检查计费设置。",
    "trialTip": "试用额度会过期，使用前请检查余额。",
    "manualTip": "只使用此服务器的密钥，测试前请查看价格。",
    "activateAI": "设为单一 AI",
    "activeAI": "已选为单一 AI",
    "freeTest": "测试将使用一次免费请求。",
    "localTest": "测试本地服务器。",
    "nvKey": "登录 NVIDIA Build，选择 Get API Key 并粘贴密钥。",
    "cbKey": "打开侧栏的 API Keys，创建并粘贴密钥。",
    "pickService": "选择服务商",
    "recommended": "推荐",
    "allServices": "全部",
    "useService": "设置",
    "openService": "打开配置",
    "addAnother": "添加其他连接",
    "syncModels": "获取 Gemini 模型",
    "loadingModels": "加载中…",
    "modelsError": "无法加载模型，仍可输入模型 ID。",
    "modelsReady": "请选择模型，费用及权限取决于项目。",
    "moreModels": "其他模型 ID",
    "extraSetup": "配置与地址",
    "freeChoices": "免费额度"
  },
  "zh-TW": {
    "providersTitle": "AI 連線",
    "providersDescription": "選擇供應商，輸入金鑰並測試連線。Gemini Helium 提供免費額度。",
    "existingAPIs": "我的連線",
    "chooseEdit": "選擇以編輯",
    "editAPI": "連線設定",
    "modelHelp": "輸入模型 ID",
    "modelTips": "選擇建議或輸入帳戶可用的模型 ID。",
    "customTip": "請填寫供應商提供的模型 ID 和完整的 Chat Completions 網址。",
    "localTip": "使用本機已安裝的模型。本機 Ollama 可留空金鑰。",
    "endpointHelp": "輸入金鑰前請確認網址。更換伺服器會清除金鑰。",
    "testProvider": "測試連線",
    "testCost": "傳送簡短測試請求，供應商可能收費。",
    "keyNeeded": "請先輸入 API 金鑰。",
    "modelNeeded": "請先輸入模型 ID。",
    "badServer": "請檢查網址，須以 /chat/completions 結尾。",
    "authFailed": "請檢查 API 金鑰和模型權限。",
    "limited": "請求受限，請檢查配額或稍後重試。",
    "notFound": "請檢查模型 ID 和網址。",
    "timedOut": "連線逾時，請重試。",
    "offlineServer": "無法連上伺服器，請檢查連線。",
    "customProvider": "自訂 API",
    "formatHelp": "支援結構化輸出時選 JSON Schema，JSON 模式選 JSON Object，否則選 Prompt only。",
    "freeRoute": "免費模型",
    "freePlan": "免費額度",
    "prototype": "免費原型開發",
    "trialOnly": "試用額度",
    "paidPlan": "付費 API",
    "localRun": "本機",
    "checkPlan": "查看價格",
    "getKey": "取得 API 金鑰",
    "keySteps": "登入並建立金鑰，貼到下方，測試連線後儲存。",
    "routerTip": "openrouter/free 會為每次請求選擇可用的免費模型，有用量限制。",
    "tierTip": "免費額度取決於帳戶方案，請先檢查計費設定。",
    "trialTip": "試用額度會過期，使用前請檢查餘額。",
    "manualTip": "只使用此伺服器的金鑰，測試前請查看價格。",
    "activateAI": "設為單一 AI",
    "activeAI": "已選為單一 AI",
    "freeTest": "測試將使用一次免費請求。",
    "localTest": "測試本機伺服器。",
    "nvKey": "登入 NVIDIA Build，選擇 Get API Key 並貼上金鑰。",
    "cbKey": "開啟側欄的 API Keys，建立並貼上金鑰。",
    "pickService": "選擇供應商",
    "recommended": "推薦",
    "allServices": "全部",
    "useService": "設定",
    "openService": "開啟設定",
    "addAnother": "新增其他連線",
    "syncModels": "載入 Gemini 模型",
    "loadingModels": "載入中…",
    "modelsError": "無法載入模型，仍可輸入模型 ID。",
    "modelsReady": "請選擇模型，費用及權限取決於專案。",
    "moreModels": "其他模型 ID",
    "extraSetup": "設定與網址",
    "freeChoices": "免費額度"
  }
};
  const copyGroups=[appearanceCopy,styleCopy,settingsCopy,settingsLifecycleCopy,settingsConflictCopy,connectionCopy,siteCopy,inspectorCopy,providerCopy];
  const supplementalCopy={};
  for(const locale of supported){
    supplementalCopy[locale]=Object.assign({},...copyGroups.map(group=>group[locale]));
  }
  let language='en';

  function t(key,params={}){
    // Supplemental English copy takes precedence over the original locale catalog.
    const text=supplementalCopy[language][key]??supplementalCopy.en[key]??baseCopy[language][key]??en[key]??key;
    const values=new Map(Object.entries(params));
    // Replace only original placeholders, never substitution syntax or tokens in inserted values.
    return text.replace(/\{([^{}]*)\}/g,(placeholder,name)=>
      values.has(name)?String(values.get(name)):placeholder);
  }
  function apply(root=document){
    for(const node of root.querySelectorAll('[data-i18n]')){
      node.textContent=t(node.dataset.i18n);
    }
    for(const node of root.querySelectorAll('[data-i18n-placeholder]')){
      node.setAttribute('placeholder',t(node.dataset.i18nPlaceholder));
    }
    for(const node of root.querySelectorAll('[data-i18n-title]')){
      const title=t(node.dataset.i18nTitle);
      node.setAttribute('title',title);
      node.setAttribute('aria-label',title);
    }
    document.documentElement.lang=language;
  }
  function setLanguage(next){
    language=supported.has(next)?next:'en';
    apply();
    return language;
  }
  function setTheme(next){
    const theme=['system','light','dark'].includes(next)?next:'system';
    document.documentElement.dataset.theme=theme;
    return theme;
  }
  async function load(){
    const saved=await chrome.storage.local.get(['uiLanguage','uiTheme']);
    setLanguage(saved.uiLanguage||'en');
    setTheme(saved.uiTheme||'system');
    return {uiLanguage:language,uiTheme:document.documentElement.dataset.theme};
  }
  globalThis.SparkI18n={t,apply,setLanguage,setTheme,load,get language(){return language;},languages:[...supported]};
})();
