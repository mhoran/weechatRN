Pod::Spec.new do |s|
  s.name           = 'EmojiPicker'
  s.version        = '1.0.0'
  s.summary        = 'Native emoji picker'
  s.author         = { 'Matt Horan' => 'matt@matthoran.com' }
  s.homepage       = 'https://github.com/mhoran/weechatRN/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: 'https://github.com/mhoran/weechatRN.git' }
  s.license        = { type: 'MIT' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,mm,swift,hpp,cpp}'

  spm_dependency(s,
    url: 'https://github.com/danielsaidi/EmojiKit.git',
    requirement: { kind: 'upToNextMinorVersion', minimumVersion: '2.5.0' },
    products: ['EmojiKit'])

  install_modules_dependencies(s)
end
