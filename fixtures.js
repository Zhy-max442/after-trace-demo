const commons = file => 'https://commons.wikimedia.org/wiki/File:'+file;
const ccsa = 'https://creativecommons.org/licenses/by-sa/3.0/';
const gpl = 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html';
const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
const credit = (title, author, url, license='', licenseUrl='', note='') =>
  ({title,author,url,license,licenseUrl,note});

const mediaSources = {
  'helen.jpg': credit('Helen Keller and Anne Sullivan in 1898','Alexander Graham Bell',commons('Helenkellerannesullivan1898.jpg'),'历史照片，来源页标记美国公有领域','','原存档扫描件'),
  'helen-reading.mp3': credit('The Story of My Life, Chapter 14','Helen Keller 著，George Cooney 朗读',commons('Helen_Keller_-_The_Story_of_My_Life_(Recording_B)_Part_14.mp3'),'CC0 1.0',cc0,'截取原 MP3 的前 38 秒'),
  'labrador.jpg': credit('Our dog (barking)','Wald-Burger8',commons('Our_dog_(barking).jpg'),'CC BY-SA 3.0',ccsa,'缩小图片尺寸'),
  'dogs-breathing-preview.mp3': credit('Dogs Breathing','Joseph Sardin','https://bigsoundbank.com/dogs-breathing-s1547.html','CC0 1.0',cc0,'保留原录音开头约 7 秒'),
  'amada-dog-barking.ogg': credit('Barking of a dog 2','Amada44',commons('Barking_of_a_dog_2.ogg'),'CC BY-SA 3.0',ccsa,'原录音'),
  'george-single-bark.ogg': credit('George vuf 1996','Broadbeer',commons('George_vuf_1996.ogg'),'作者释入公有领域','','原录音'),
  'wesnoth.jpg': credit('Wesnoth 1.9.0 游戏截图','The Battle for Wesnoth 贡献者',commons('Wesnoth-1.9.0-1_screenshot1.jpg'),'CC BY-SA 3.0',ccsa,'原截图'),
  'konrad.png': credit('Battle for Wesnoth — Konrad','David White 及 Wesnoth 贡献者',commons('Battle_for_Wesnoth_-_Konrad.png'),'GPL-2.0-or-later',gpl,'原游戏立绘'),
  'wesnoth-preview.ogg': credit('The Battle for Wesnoth 主菜单配乐','The Battle for Wesnoth 音乐贡献者','https://github.com/wesnoth/wesnoth/blob/master/data/core/music/main_menu.ogg','GPL-2.0-or-later',gpl,'原配乐开头约 11 秒，原始版本见来源页'),
  'trace-one.jpg': credit('织迹台产品渲染','余迹 After Trace 毕业设计','','','','来自用户提供的多视角 3 渲染图，转存为 JPEG')
};

const fixture = key => ({key, name:key, source:mediaSources[key]});
const record = (id, title, date, story, media=[], sources=[]) =>
  ({id,title,date,story,media,sources});

const demos = [
  {id:'sample-helen',type:'human',name:'海伦·凯勒',context:'出版作品与历史照片',period:'1898 / 2010',
   about:'从一张历史合影到一本自传。这里收录真实照片、可阅读的作品记录和公开有声书片段。',cover:fixture('helen.jpg'),sample:true,
   moments:[
    record('helen-photo','她与安妮·沙利文','1898','海伦·凯勒与老师安妮·沙利文的合影。照片由亚历山大·格雷厄姆·贝尔拍摄，后刊于《Popular Science Monthly》。',[fixture('helen.jpg')]),
    record('helen-audio','《我的一生》第十四章','2010-02-04','海伦·凯勒回顾童年写作经历的篇章。这里保存的是 George Cooney 为 LibriVox 朗读的开头 38 秒。',[fixture('helen-reading.mp3')]),
    record('helen-book','《我的一生》电子书','','自传写到她童年学习语言、阅读和写作的过程，以及进入拉德克利夫学院前后的求学经历。Project Gutenberg 收录了英文全本。',[],[credit('The Story of My Life','Helen Keller','https://www.gutenberg.org/ebooks/2397')])
   ]},
  {id:'sample-dogs',type:'pet',name:'拉布拉多的声音档案',context:'犬只照片与现场收音',period:'1996–2016',
   about:'把狗叫、喘气与一张照片一起收存。每条资料保留各自的出处，试听中的犬只来自不同记录。',cover:fixture('labrador.jpg'),sample:true,
   moments:[
    record('dog-photo','吠叫时的照片','2016-09-30','摄影者记录自家的巧克力色拉布拉多吠叫的瞬间。这张照片显示的是单独的一次影像记录。',[fixture('labrador.jpg')]),
    record('dog-breath','一段喘气声','','Joseph Sardin 在户外收录两只大型犬喘气的声音。站内试听保留开头约 7 秒，来源页可听完整录音。',[fixture('dogs-breathing-preview.mp3')]),
    record('dog-barks','接连几声犬吠','2014-04-17','Amada44 上传的实录犬吠。可以把它和下一条更短的声音分别加入织迹台，试着用旋钮切换。',[fixture('amada-dog-barking.ogg')]),
    record('dog-george','George 的一声短吠','1996','这段短录音来自一只名叫 George 的拉布拉多，作者标注时间约为 1996 年。',[fixture('george-single-bark.ogg')])
   ]},
  {id:'sample-konrad',type:'avatar',name:'Konrad',context:'《韦诺之战》角色档案',period:'开源游戏存档示例',
   about:'用角色立绘、真实游戏截图和原声，保留辨认一个虚拟角色所需的线索。',cover:fixture('wesnoth.jpg'),sample:true,
   moments:[
    record('wesnoth-portrait','Konrad 的官方立绘','','Konrad 是《韦诺之战》战役 Heir to the Throne 中的角色。此立绘来自 1.4.2 版游戏资源。',[fixture('konrad.png')]),
    record('wesnoth-scene','1.9.0 版游戏画面','2010-08-16','这是一张公开归档的游戏截图，用来保存当时的地图、界面和画面风格。',[fixture('wesnoth.jpg')]),
    record('wesnoth-audio','启动画面配乐','','音轨取自游戏源代码仓库内的 main_menu.ogg，对应主菜单场景。站内保存开头片段，完整音频见来源。',[fixture('wesnoth-preview.ogg')])
   ]}
];

const typeNames={human:'人物',pet:'宠物',avatar:'角色'};
const typeEnglish={human:'HUMAN',pet:'COMPANION',avatar:'AVATAR'};
