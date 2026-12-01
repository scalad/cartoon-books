# 科学绘本扩充与重复游玩记录

## 这次改了什么
现有故事的主要体验问题是通关后停止交互、重玩顺序固定、操作依赖按钮。现已加入：
- 直接操作实验画面：拖兔子、抬滑道、点行李装卸；原有按钮保留等效操作。
- 通关后的自由实验，以及按科学目标组织的发现卡。相邻卡片不重复，允许试错，重复完成同一卡片不重复计数。
- 音乐会自由实验支持连续切换音高、点弦弹奏，不在每个音符后自动插入解说。
- 手机和平板按实际画布尺寸计算触摸坐标；减少动画时仍能听到乐器声音。

## 新增绘本
书架由原有 3 本扩为 6 本，内容来源为 [science-data.js](science-data.js)。

| 绘本 | 孩子要做什么 | 科学来源 |
|---|---|---|
| 磁铁的寻宝口袋 | 找出能被吸起的材料，再比较铁和铝 | [Science World](https://www.scienceworld.ca/resource/magnetic-attraction/) |
| 小禾的森林音乐会 | 改变振动弦长，听不同音调，自由弹奏 | [Science Buddies：弦的音调](https://www.sciencebuddies.org/teacher-resources/lesson-plans/sound-wave-frequency-amplitude) |
| 跷跷板上的野餐 | 移动右边积木，让木板平衡或倾向一边 | [Science Buddies：杠杆](https://www.sciencebuddies.org/teacher-resources/lesson-plans/lifting-with-a-lever) |

每本均含故事、猜想、实验、讲述发现，以及学龄前和小学低年级提示。新内容保留模型边界：普通磁铁不能明显吸起所有金属；弦的比较固定张力与材料；平衡板忽略板重和支点摩擦。

## 制作来源
新插图使用内置 image_gen 生成，提示词保存在 [art-prompts.json](science-assets/art-prompts.json)。
最终插图：[磁铁](science-assets/magnet.jpg)、[音乐会](science-assets/sound.jpg)、[平衡板](science-assets/balance.jpg)；同目录保留原始 PNG。
原有插图和花园背景继续使用，页面加载 JPEG 副本。

中文合成朗读使用项目已有 node-edge-tts；当前清单共 133 段，见 [audio/manifest.json](science-assets/audio/manifest.json)。覆盖故事、选项、设置、结果、分龄提示、发现卡和直接操作引导。乐器实验音由 Web Audio 合成。生成脚本现在按文案判断是否需要更新音频，成功后更新清单。

## 试玩与验证
原始结果保存在 [validation.json](science-assets/validation.json)，可复跑：
- `python scripts/science-playtest.py`
- `python scripts/science-interaction-test.py`
- `node --test science.test.js poetry.test.js`

| 检查 | 实际覆盖 | 结果 |
|---|---|---|
| 修改前复玩 | 原有故事分别走桌面、手机、朗读专项流程，共 9 次完整故事 | 通过；据此改进重玩方式 |
| 修改后完整流程 | 全部 6 本分别走桌面、手机、减少动画及朗读检查，共 18 次完整故事 | 通过 |
| 直接操作与反复游玩 | 1440、390、820 像素宽度下的全部实验；鼠标与真实触摸事件 | 通过 |
| 发现卡 | 每个实验、每种宽度抽取 3 张；先选错，再完成，再重复完成 | 通过；相邻不重复、无重复计数 |
| 乐器 | 连续低、中、高、低音；读取实际音频分析器波形；退出后停止 | 波形非零，频率顺序正确 |
| 朗读与异常 | 音频解码、暂停继续、快速切换、退出停止、加载失败恢复、存储不可用 | 通过 |
| Node 检查 | 科学素材与内容 5 项；古诗回归 18 项 | 通过 |

完整流程检查解码了当时已有的 132 段音频；随后新增发现卡完成提示，单独补验其解码和播放。全部清单共 133 段。发现卡和触摸专项还进行了额外重复尝试，上述次数未将这些算作完整故事。

## 试玩中继续修正
- 自由演奏不再每个音符后插入解说，允许快速换音。
- 手机和平板画布不再因居中留白导致触摸坐标偏移。
- 减少动画模式保留声音播放时长，避免乐器还没发声就结束。
- 切到后台会停止声音与未完成的动画，避免回到页面时多记一次任务。

这些结果来自浏览器操作、画面检查和音频播放验证，尚未进行真实儿童可用性测试。
