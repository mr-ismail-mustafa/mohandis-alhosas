/* مكتبة أمثلة المحفزات السبعة لكل مادة، منقولة من عرض المعلم إسماعيل مصطفى «عرض المحفزات المحسّن» (٦٩ صفحة).
   في العرض لكل محفز ثلاث شرائح «أمثلة واقعية» فيها مثال في كل مادة، ومع كل مثال «كيف تتنفذ في الحصة؟».
   النقل بأمانة: نص العرض كما هو، بلا تأليف ولا إضافة. الأمثلة تُحقن في الخطة والبرومبتات الجاهزة كتخيّل للموديل
   عن كيفية تطبيق المحفز في المادة، وليست محتوى الدرس. */

export const DECK_SUBJECTS = ['رياضيات', 'لغتي', 'إنجليزي', 'علوم', 'إسلاميات', 'دراسات اجتماعية'];

/* مسمّى المادة في شاشة الإنشاء ← مسمّاها في العرض */
const SUBJECT_ALIAS = {
  'رياضيات': 'رياضيات', 'الرياضيات': 'رياضيات',
  'لغتي': 'لغتي', 'اللغة العربية': 'لغتي',
  'علوم': 'علوم', 'العلوم': 'علوم',
  'لغة إنجليزية': 'إنجليزي', 'إنجليزي': 'إنجليزي', 'الإنجليزية': 'إنجليزي', 'اللغة الإنجليزية': 'إنجليزي',
  'دراسات إسلامية': 'إسلاميات', 'إسلاميات': 'إسلاميات', 'الدراسات الإسلامية': 'إسلاميات',
  'دراسات اجتماعية': 'دراسات اجتماعية', 'اجتماعيات': 'دراسات اجتماعية', 'الاجتماعيات': 'دراسات اجتماعية',
};
export const deckSubject = (subject) => SUBJECT_ALIAS[String(subject || '').trim()] || '';

export const TRIGGER_EXAMPLES = [
  {
    id: 'curiosity',
    name: { ar: 'الفضول', en: 'Curiosity' },
    principle: { ar: 'فجوة الاكتشاف: نعرض جزءًا ونخفي الباقي', en: 'The discovery gap: show a part and hide the rest' },
    examples: {
      'رياضيات': {
        title: { ar: 'نتيجة مخفية', en: 'A hidden result' },
        example: {
          ar: 'يعرض المعلم ٢٨ + ٤٧ ويغطي الناتج ببطاقة، ويسأل: الناتج أكبر من ٧٠ أم أصغر؟',
          en: 'The teacher shows 28 + 47 and covers the result with a card, then asks: is the result more than 70 or less?',
        },
        steps: {
          ar: 'كل طالب يرفع إبهامه لفوق أو لتحت، ثم يحسبون عموديًا بأنفسهم. يرفع المعلم البطاقة أخيرًا، فتتحول عملية الجمع إلى لحظة كشف كانوا ينتظرونها.',
          en: 'Every student raises a thumb up or down, then they work the column out themselves. The teacher lifts the card last, so the addition turns into a reveal they were waiting for.',
        },
      },
      'لغتي': {
        title: { ar: 'نص بلا نهاية', en: 'A story with no ending' },
        example: {
          ar: 'يعرض المعلم أول سطرين من قصة «السلحفاة والأرنب» ويخفي بقيتها، ويسأل: ماذا حدث بعد ذلك؟',
          en: 'The teacher shows the first two lines of "The Tortoise and the Hare" and hides the rest, then asks: what happened next?',
        },
        steps: {
          ar: 'يقول: «النهاية عندي ومش هقولها دلوقتي». كل طالب يكتب توقعه في سطر، ثم يقرأ المعلم النص كاملًا ويقارن الطالب توقعاتهم بالنص، فيدخل درس القراءة وهم يبحثون عن الإجابة.',
          en: 'He says: "I have the ending and I am not telling it now." Each student writes a prediction in one line, then the teacher reads the whole text and the class compares their predictions with it, so they enter the reading lesson hunting for the answer.',
        },
      },
      'إنجليزي': {
        title: { ar: 'كلمة ناقصة الحروف', en: 'A word with a missing letter' },
        example: {
          ar: 'يكتب المعلم على السبورة: c _ t ويخفي الحرف الأوسط، وبجانبها صورة قطة بلا اسم.',
          en: 'The teacher writes c _ t on the board with the middle letter hidden, next to a picture of a cat with no name.',
        },
        steps: {
          ar: 'الطالب يخمنون الحرف بصوت واحد، ثم ينطق المعلم cat ويعرض كلمات مشابهة. الفجوة في الكلمة جعلتهم يركزون في كل حرف قبل أن يعرفوا الدرس.',
          en: 'Students guess the letter in one voice, then the teacher says "cat" and shows similar words. The gap in the word made them focus on every letter before the lesson even started.',
        },
      },
      'علوم': {
        title: { ar: 'نبتة بلا ماء', en: 'A plant with no water' },
        example: {
          ar: 'يعرض المعلم صورتين لنبتة: واحدة خضراء والثانية ذابلة، ويخفي سبب الفرق.',
          en: 'The teacher shows two pictures of a plant, one green and one wilted, and hides the reason for the difference.',
        },
        steps: {
          ar: 'يسأل: «إيه اللي حصل للنبتة التانية؟» الطالب يقترحون أسبابًا، ثم يكشف أن الفرق هو الماء، وينطلق درس احتياجات النبات من سؤالهم هم.',
          en: 'He asks: "What happened to the second plant?" Students suggest causes, then he reveals that the difference is water, and the lesson on plant needs starts from their own question.',
        },
      },
      'إسلاميات': {
        title: { ar: 'سؤال قبل الدرس', en: 'A question before the lesson' },
        example: {
          ar: 'يكتب المعلم: «عمل صغير يفتح لك أبواب الجنة ... ما هو؟» ويؤجل الإجابة.',
          en: 'The teacher writes: "A small deed opens the gates of Paradise for you ... what is it?" and delays the answer.',
        },
        steps: {
          ar: 'الطالب يقترحون: الصلاة، الصدق، بر الوالدين. ثم يبدأ درس فضل الصلاة ويكشف أن الإجابة هي الصلاة، فيسمعون الدرس وهم يتحققون من تخمينهم.',
          en: 'Students suggest: prayer, honesty, kindness to parents. Then the lesson on the virtue of prayer begins and he reveals the answer is prayer, so they listen while checking their own guess.',
        },
      },
      'دراسات اجتماعية': {
        title: { ar: 'خريطة بلا أسماء', en: 'A map with no names' },
        example: {
          ar: 'يعرض المعلم خريطة المملكة بلا أسماء مدن، وعليها نجمة في مكان الرياض فقط.',
          en: 'The teacher shows a map of the Kingdom with no city names, with a single star where Riyadh is.',
        },
        steps: {
          ar: 'يسأل: «النجمة دي مدينة إيه؟» الطالب يخمنون من موقعها، ثم تظهر الأسماء واحدًا واحدًا. كل اسم يظهر يكشف جزءًا من الخريطة كان مخفيًا.',
          en: 'He asks: "Which city is this star?" Students guess from its position, then the names appear one by one. Every name revealed uncovers a part of the map that was hidden.',
        },
      },
    },
  },
  {
    id: 'mystery',
    name: { ar: 'الغموض', en: 'Mystery' },
    principle: { ar: 'ملف غامض لا يُفتح فورًا، نلّمّح ونؤجل الكشف', en: 'A mystery file that is not opened at once: hint and delay the reveal' },
    examples: {
      'رياضيات': {
        title: { ar: 'الصندوق المغلق', en: 'The closed box' },
        example: {
          ar: 'صندوق مغلق على السبورة أو المكتب، وداخله عدد من المكعبات لا يعرفه الطالب.',
          en: 'A closed box on the board or the desk, holding a number of cubes the students do not know.',
        },
        steps: {
          ar: 'يلّمّح المعلم: «العدد بين ٢٠ و٣٠، ولو جمعنا عليه ٥ يبقى ٣٢». الطالب يحلون ليصلوا للعدد، ثم يفتح الصندوق ويعدّون المكعبات للتأكد.',
          en: 'The teacher hints: "The number is between 20 and 30, and if we add 5 it becomes 32." Students work it out, then open the box and count the cubes to check.',
        },
      },
      'لغتي': {
        title: { ar: 'ظرف الكلمة السرية', en: 'The secret-word envelope' },
        example: {
          ar: 'يضع المعلم ظرفًا مغلقًا على المكتب مكتوبًا عليه: «كلمة اليوم السرية»، ولا يفتحه إلا آخر الحصة.',
          en: 'The teacher puts a sealed envelope on the desk marked "today\'s secret word" and opens it only at the end of the lesson.',
        },
        steps: {
          ar: 'طوال الدرس يلّمّح: «الكلمة فعل ماضٍ ... تبدأ بحرف الكاف». الطالب يجمعون التلميحات ويخمنون، ويُفتح الظرف في النهاية فيكتشفون أنها «كتَب» من درس الأفعال.',
          en: 'All through the lesson he hints: "The word is a past-tense verb ... it starts with k." Students collect the hints and guess, and the envelope opens at the end to reveal "wrote" from the verbs lesson.',
        },
      },
      'إنجليزي': {
        title: { ar: 'حقيبة الأسرار', en: 'The mystery bag' },
        example: {
          ar: 'حقيبة مغلقة فيها مجسمات: تفاحة وقلم وكتاب، والمعلم يلّمّح بالإنجليزية: It is red.',
          en: 'A closed bag holding objects: an apple, a pen and a book, and the teacher hints in English: "It is red."',
        },
        steps: {
          ar: 'الطالب يخمنون بالإنجليزية: apple؟ ثم يخرج المعلم الشيء وينطق اسمه. كل تلميح يقربهم، وكل إخراج يكشف كلمة جديدة من درس المفردات.',
          en: 'Students guess in English: apple? Then the teacher takes the object out and says its name. Every hint brings them closer, and every reveal uncovers a new word from the vocabulary lesson.',
        },
      },
      'علوم': {
        title: { ar: 'العلبة التي تصدر صوتًا', en: 'The box that makes a sound' },
        example: {
          ar: 'علبة مغلقة يهزها المعلم فيسمع الطالب صوتًا، ويسأل: ما الذي بالداخل؟',
          en: 'A closed box the teacher shakes so students hear a sound, and he asks: what is inside?',
        },
        steps: {
          ar: 'كل طالب يرسم توقعه، ثم يفتح المعلم العلبة فيجد مغناطيسًا يجذب مشابك معدنية. الغموض حول الصوت يقودهم مباشرة إلى درس المغناطيس.',
          en: 'Each student draws a prediction, then the teacher opens the box to find a magnet that attracts metal clips. The mystery of the sound leads them straight into the magnets lesson.',
        },
      },
      'إسلاميات': {
        title: { ar: 'الباب المغلق', en: 'The closed door' },
        example: {
          ar: 'يرسم المعلم بابًا مغلقًا على السبورة ويكتب: «خلف هذا الباب عمل يحبه الله».',
          en: 'The teacher draws a closed door on the board and writes: "Behind this door is a deed God loves."',
        },
        steps: {
          ar: 'يلّمّح أثناء الدرس: «يبدأ بالنية ... ويُفعل خمس مرات». في النهاية يُفتح الباب وتظهر كلمة «الصلاة»، فيربط الطالب التلميحات بالدرس كله.',
          en: 'He hints during the lesson: "It starts with intention ... and is done five times." At the end the door opens and the word "prayer" appears, so students tie every hint to the whole lesson.',
        },
      },
      'دراسات اجتماعية': {
        title: { ar: 'رسالة من الماضي', en: 'A letter from the past' },
        example: {
          ar: 'ظرف مكتوب عليه: «رسالة من جدك قبل ٥٠ سنة»، يقرأ المعلم سطرًا واحدًا كل مرة.',
          en: 'An envelope marked "a letter from your grandfather 50 years ago"; the teacher reads one line at a time.',
        },
        steps: {
          ar: 'بعد كل سطر يسأل: «كانوا عايشين إزاي؟» الطالب يقارنون بيوتهم ووسائل نقلهم بما في الرسالة، ويُستكمل الدرس عن تغير الحياة مع الزمن.',
          en: 'After each line he asks: "How did they live?" Students compare their homes and transport with what the letter says, and the lesson continues on how life changed over time.',
        },
      },
    },
  },
  {
    id: 'anticipation',
    name: { ar: 'التوقع', en: 'Prediction' },
    principle: { ar: 'قبل أن نكشف: ماذا لاحظت؟ وماذا سيحدث؟', en: 'Before we reveal: what did you notice? What will happen?' },
    examples: {
      'رياضيات': {
        title: { ar: 'خمّن الناتج أولًا', en: 'Guess the result first' },
        example: {
          ar: 'قبل حل ٦ × ٩ يسأل المعلم: الناتج قريب من ٤٠ أم ٥٠ أم ٦٠؟',
          en: 'Before solving 6 × 9 the teacher asks: is the result closer to 40, 50 or 60?',
        },
        steps: {
          ar: 'الطالب يصوتون برفع اليد، ثم يحسبون بالعد القفزي أو جدول الضرب. من توقع صح يشرح كيف عرف، فيتعلم الجميع تقدير الناتج قبل الحساب.',
          en: 'Students vote by raising hands, then compute by skip counting or the times table. Whoever predicted right explains how they knew, so the class learns to estimate before calculating.',
        },
      },
      'لغتي': {
        title: { ar: 'ماذا سيحدث للبطل؟', en: 'What will happen to the character?' },
        example: {
          ar: 'يقرأ المعلم نصف قصة «الثعلب والعنب» ويتوقف قبل النهاية.',
          en: 'The teacher reads half of "The Fox and the Grapes" and stops before the ending.',
        },
        steps: {
          ar: 'كل طالب يقول توقعه ويعلله بكلمة من النص: «أتوقع... لأن...». ثم تُقرأ النهاية، ويتعلم الطالب أن التوقع الجيد له دليل من القراءة.',
          en: 'Each student gives a prediction and justifies it with a word from the text: "I expect ... because ...". Then the ending is read, and students learn that a good prediction has evidence in the reading.',
        },
      },
      'إنجليزي': {
        title: { ar: 'What happens next?', en: 'What happens next?' },
        example: {
          ar: 'يعرض المعلم صورة ولد يركب دراجة والسماء تمطر، ويسأل: What happens next?',
          en: 'The teacher shows a picture of a boy riding a bike in the rain and asks: What happens next?',
        },
        steps: {
          ar: 'الطالب يجيبون بجمل قصيرة: He will fall / He is wet، ثم يعرض الصورة التالية. التوقع بالإنجليزية يدفعهم لتكوين جمل قبل أن يطلبها الدرس.',
          en: 'Students answer in short sentences: "He will fall" / "He is wet", then the next picture is shown. Predicting in English pushes them to build sentences before the lesson asks for them.',
        },
      },
      'علوم': {
        title: { ar: 'ماذا سيحدث للمكعب؟', en: 'What will happen to the ice cube?' },
        example: {
          ar: 'يضع المعلم مكعب ثلج في كوب ماء دافئ ويسأل قبل أن يذوب: ماذا سيحدث؟',
          en: 'The teacher drops an ice cube into a cup of warm water and asks before it melts: what will happen?',
        },
        steps: {
          ar: 'الطالب يرسمون توقعهم، ثم يراقبون الذوبان ويسجلون ما حدث فعلًا. المقارنة بين التوقع والملاحظة هي قلب درس حالات المادة.',
          en: 'Students draw their prediction, then watch the melting and record what actually happened. Comparing prediction with observation is the heart of the states-of-matter lesson.',
        },
      },
      'إسلاميات': {
        title: { ar: 'ماذا فعل النبي ﷺ؟', en: 'What did the Prophet do?' },
        example: {
          ar: 'يحكي المعلم موقفًا من السيرة ويتوقف قبل تصرف النبي ﷺ: «فماذا تتوقع أنه فعل؟»',
          en: 'The teacher tells an event from the Prophet\'s life and stops before his action: "So what do you expect he did?"',
        },
        steps: {
          ar: 'الطالب يقترحون تصرفات، ثم يكمل المعلم القصة. التوقع قبل الكشف يجعلهم يقارنون تصرفهم بتصرف النبي ﷺ ويتعلمون الخلق من المقارنة.',
          en: 'Students suggest actions, then the teacher finishes the story. Predicting before the reveal makes them compare their own action with the Prophet\'s and learn the character trait from that comparison.',
        },
      },
      'دراسات اجتماعية': {
        title: { ar: 'أين يسكن الناس؟', en: 'Where do people live?' },
        example: {
          ar: 'يعرض المعلم خريطة فيها نهر وصحراء وجبال، ويسأل: أين تتوقع أن يسكن الناس أكثر؟',
          en: 'The teacher shows a map with a river, a desert and mountains and asks: where do you expect most people to live?',
        },
        steps: {
          ar: 'الطالب يضعون علامة على المكان ويبررون: قرب الماء. ثم تظهر المدن الحقيقية على الخريطة، فيكتشفون علاقة السكان بالماء بأنفسهم.',
          en: 'Students mark a place and justify it: near the water. Then the real cities appear on the map, and they discover the link between settlement and water for themselves.',
        },
      },
    },
  },
  {
    id: 'contradict',
    name: { ar: 'خالف تعرف', en: 'Counter-intuitive' },
    principle: { ar: 'شيء غير مألوف لا يطابق المنطق، يوقظ ويفتح الجدل', en: 'Something unfamiliar that defies logic: it wakes them up and opens a debate' },
    examples: {
      'رياضيات': {
        title: { ar: 'إجابة خاطئة بثقة', en: 'A confident wrong answer' },
        example: {
          ar: 'يكتب المعلم بخط كبير: ٣ + ٢ = ٦ ويقول: «أنا متأكد».',
          en: 'The teacher writes in large letters: 3 + 2 = 6 and says: "I am sure."',
        },
        steps: {
          ar: 'الطالب يعترضون ويعدّون على أصابعهم أو بالمكعبات ليثبتوا أنها ٥. الاعتراض على المعلم نفسه يوقظ الفصل كله ويثبت مفهوم الجمع.',
          en: 'Students object and count on their fingers or with cubes to prove it is 5. Objecting to the teacher himself wakes the whole class and fixes the concept of addition.',
        },
      },
      'لغتي': {
        title: { ar: 'جملة مقلوبة', en: 'A jumbled sentence' },
        example: {
          ar: 'يكتب المعلم: «شرَب الولَد الكتاب وقرَأ الماء» وينتظر الاعتراض.',
          en: 'The teacher writes: "The boy drank the book and read the water" and waits for the objection.',
        },
        steps: {
          ar: 'الطالب يضحكون ويصححون: شرب الماء وقرأ الكتاب. ثم يسأل: «عرفتوا منين؟» فيصلون بأنفسهم إلى معنى الفعل والفاعل والمفعول به.',
          en: 'Students laugh and correct it: he drank the water and read the book. Then he asks: "How did you know?" and they reach the meaning of verb, subject and object on their own.',
        },
      },
      'إنجليزي': {
        title: { ar: 'The elephant is small', en: 'The elephant is small' },
        example: {
          ar: 'يكتب المعلم: The elephant is small. The ant is big. ويسأل: Is it true?',
          en: 'The teacher writes: The elephant is small. The ant is big. and asks: Is it true?',
        },
        steps: {
          ar: 'الطالب يصرخون: No! ويصححون الجملتين بتبديل الصفتين. الخطأ المقصود علّم معنى big وsmall أسرع من أي شرح.',
          en: 'Students shout: No! and fix both sentences by swapping the adjectives. The deliberate mistake taught the meaning of big and small faster than any explanation.',
        },
      },
      'علوم': {
        title: { ar: 'سمكة تطير', en: 'A flying fish' },
        example: {
          ar: 'يعرض المعلم صورة سمكة بأجنحة تطير فوق السحاب ويسأل: ما الخطأ هنا؟',
          en: 'The teacher shows a picture of a fish with wings flying above the clouds and asks: what is wrong here?',
        },
        steps: {
          ar: 'الطالب يعددون: السمكة تعيش في الماء وتتنفس بالخياشيم. ثم يصنفون حيوانات حقيقية حسب بيئتها، فالصورة المستحيلة فتحت باب التصنيف.',
          en: 'Students list the reasons: a fish lives in water and breathes through gills. Then they classify real animals by habitat, so the impossible picture opened the door to classification.',
        },
      },
      'إسلاميات': {
        title: { ar: 'وضوء بالعكس', en: 'Wudu in reverse' },
        example: {
          ar: 'يمثل المعلم الوضوء بترتيب خاطئ: يغسل قدميه أولًا ثم وجهه، ويسأل: صح كده؟',
          en: 'The teacher acts out wudu in the wrong order: washing his feet first, then his face, and asks: is that right?',
        },
        steps: {
          ar: 'الطالب يعترضون ويرتبون الخطوات صحيحة بأصواتهم، ثم يؤديها المعلم بالترتيب الصحيح. الخطأ المتعمد رسّخ ترتيب الوضوء أكثر من التلقين.',
          en: 'Students object and put the steps in the right order aloud, then the teacher performs it correctly. The deliberate mistake fixed the order of wudu better than recitation.',
        },
      },
      'دراسات اجتماعية': {
        title: { ar: 'خريطة مقلوبة', en: 'An upside-down map' },
        example: {
          ar: 'يعرض المعلم خريطة المملكة مقلوبة، والجنوب في الأعلى.',
          en: 'The teacher shows a map of the Kingdom upside down, with the south at the top.',
        },
        steps: {
          ar: 'الطالب يلاحظون الخلل ويطلبون قلبها، ثم يحددون الاتجاهات الأربعة على الخريطة الصحيحة. المقلوب جعلهم يدققون في الشمال والجنوب.',
          en: 'Students notice the fault and ask to flip it, then mark the four directions on the correct map. The upside-down map made them look closely at north and south.',
        },
      },
    },
  },
  {
    id: 'kinesthetic',
    name: { ar: 'الحركي', en: 'Movement' },
    principle: { ar: 'الجسد يجيب: استجابة بسيطة مع عملية عقلية عميقة', en: 'The body answers: a simple response with deep thinking behind it' },
    examples: {
      'رياضيات': {
        title: { ar: 'اقفز بقدر الناتج', en: 'Jump the answer' },
        example: {
          ar: 'يسأل المعلم: ٤ + ٣ = ؟ والطالب يقفزون ٧ قفزات وهم يعدّون بصوت عالٍ.',
          en: 'The teacher asks: 4 + 3 = ? and students jump 7 times counting out loud.',
        },
        steps: {
          ar: 'كل قفزة بعدد، فالعد يمر بالجسم كله. ثم مسائل أصعب: قفزات للأمام للجمع، وخطوات للخلف للطرح، فيتحرك الفصل مع كل عملية.',
          en: 'Each jump is a number, so counting passes through the whole body. Then harder problems: jumps forward for addition and steps back for subtraction, so the class moves with every operation.',
        },
      },
      'لغتي': {
        title: { ar: 'قف للفعل واجلس للاسم', en: 'Stand for a verb, sit for a noun' },
        example: {
          ar: 'يقول المعلم كلمات: كتَب، مدرسة، لعِب، قلم، والطالب يقفون للفعل ويجلسون للاسم.',
          en: 'The teacher says words: wrote, school, played, pen, and students stand for a verb and sit for a noun.',
        },
        steps: {
          ar: 'من يخطئ يجلس ويتابع، وآخر الواقفين هو البطل. الجسد يجيب قبل اللسان، والتمييز بين الاسم والفعل يصبح لعبة لا حفظًا.',
          en: 'Whoever slips sits and watches, and the last one standing is the champion. The body answers before the tongue, and telling nouns from verbs becomes a game rather than memorising.',
        },
      },
      'إنجليزي': {
        title: { ar: 'Simon Says', en: 'Simon Says' },
        example: {
          ar: 'يقول المعلم: Simon says touch your head، ومن ينفذ دون Simon says يخرج من اللعبة.',
          en: 'The teacher says: Simon says touch your head, and whoever acts without "Simon says" is out.',
        },
        steps: {
          ar: 'الطالب ينفذون أوامر إنجليزية بأجسادهم: jump, clap, turn around. الحركة تثبت معنى كل فعل، والانتباه شرط للبقاء في اللعبة.',
          en: 'Students carry out English commands with their bodies: jump, clap, turn around. The movement fixes the meaning of each verb, and attention is the price of staying in the game.',
        },
      },
      'علوم': {
        title: { ar: 'كن أنت النبتة', en: 'Be the plant' },
        example: {
          ar: 'يقلد الطالب نمو النبتة: ينحنون كبذرة، ثم يمدون أذرعهم كأوراق نحو الشمس.',
          en: 'Students imitate a plant growing: they curl up as a seed, then stretch their arms like leaves towards the sun.',
        },
        steps: {
          ar: 'المعلم يروي مراحل النمو وهم يمثلونها بأجسادهم. حين يصل لدرس أجزاء النبات، كل طالب عاش المراحل بنفسه.',
          en: 'The teacher narrates the stages of growth while they act them out. When the lesson on plant parts arrives, every student has lived the stages themselves.',
        },
      },
      'إسلاميات': {
        title: { ar: 'مثّل خطوات الوضوء', en: 'Act out the steps of wudu' },
        example: {
          ar: 'يؤدي الطالب حركات الوضوء في أماكنهم دون ماء، خطوة خطوة مع المعلم.',
          en: 'Students perform the movements of wudu in their places without water, step by step with the teacher.',
        },
        steps: {
          ar: 'غسل اليدين، المضمضة، غسل الوجه ... كل خطوة بحركة. من ينسى خطوة يتوقف، فيتعلمون الترتيب بالجسد قبل التطبيق بالماء.',
          en: 'Washing the hands, rinsing the mouth, washing the face ... every step with a movement. Whoever forgets a step stops, so they learn the order with the body before doing it with water.',
        },
      },
      'دراسات اجتماعية': {
        title: { ar: 'اتجه للشمال', en: 'Face north' },
        example: {
          ar: 'يقف الطالب ويشير المعلم: «الشمال!» فيدورون جميعًا نحو الشمال الحقيقي في الفصل.',
          en: 'Students stand, the teacher calls "North!" and they all turn to the real north inside the classroom.',
        },
        steps: {
          ar: 'ثم الجنوب والشرق والغرب بسرعة متزايدة. الاتجاهات الأربعة تدخل الجسم قبل الخريطة، فلا ينسونها عند قراءتها.',
          en: 'Then south, east and west, faster each time. The four directions enter the body before the map, so they do not forget them when reading one.',
        },
      },
    },
  },
  {
    id: 'surprise',
    name: { ar: 'المفاجأة', en: 'Surprise' },
    principle: { ar: 'باب المفاجأة: ثلاثة أبواب، يخمّن ثم يتفاجأ بالمعلومة', en: 'The surprise door: three doors, guess, then be surprised by the information' },
    examples: {
      'رياضيات': {
        title: { ar: 'باب النقاط', en: 'The points door' },
        example: {
          ar: 'ثلاثة أبواب: خلفها ١٠ نقاط، أو سؤال سريع، أو «حظ أوفر».',
          en: 'Three doors: behind them 10 points, a quick question, or "better luck next time".',
        },
        steps: {
          ar: 'كل مجموعة تختار بابًا بعد حل مسألة صحيحة. المفاجأة تكافئ الحل الصحيح وتجعل المسألة التالية مطلوبة لا مفروضة.',
          en: 'Each group picks a door after solving a problem correctly. The surprise rewards the right answer and makes the next problem wanted rather than imposed.',
        },
      },
      'لغتي': {
        title: { ar: 'ثلاثة أبواب وكلمة', en: 'Three doors and a word' },
        example: {
          ar: 'ثلاثة أبواب على الشاشة، خلف واحد منها كلمة اليوم، وخلف الآخرين صورتان مضحكتان.',
          en: 'Three doors on screen: behind one is today\'s word, behind the others two funny pictures.',
        },
        steps: {
          ar: 'الطالب يختارون بابًا بالتصويت، فإذا فتحوا الصورة ضحكوا واختاروا غيره. حين تظهر الكلمة يقرأونها ويضعونها في جملة، فالمفاجأة قادتهم للكلمة.',
          en: 'Students pick a door by vote; if they open the picture they laugh and choose again. When the word appears they read it and put it in a sentence, so the surprise led them to the word.',
        },
      },
      'إنجليزي': {
        title: { ar: 'Surprise doors', en: 'Surprise doors' },
        example: {
          ar: 'ثلاثة أبواب ملونة، خلف كل باب حيوان: cat, dog, bird، والطالب يخمنون بالإنجليزية.',
          en: 'Three coloured doors, behind each an animal: cat, dog, bird, and students guess in English.',
        },
        steps: {
          ar: 'من يخمن صح ينطق اسم الحيوان ويقلد صوته. المفاجأة وراء الباب تجعل نطق الكلمة الإنجليزية لحظة فوز.',
          en: 'Whoever guesses right says the animal\'s name and imitates its sound. The surprise behind the door turns pronouncing the English word into a winning moment.',
        },
      },
      'علوم': {
        title: { ar: 'ما خلف الباب؟', en: 'What is behind the door?' },
        example: {
          ar: 'ثلاثة أبواب خلفها: صورة شمس، وصورة قمر، وصورة نجمة، والطالب يخمنون قبل الفتح.',
          en: 'Three doors hiding a picture of the sun, the moon and a star, and students guess before the doors open.',
        },
        steps: {
          ar: 'بعد كل فتح يسأل المعلم سؤالًا سريعًا عن الصورة. المفاجأة تفتح درس الشمس والقمر والنجوم بسؤال لا بمعلومة جاهزة.',
          en: 'After each door opens the teacher asks a quick question about the picture. The surprise opens the lesson on the sun, moon and stars with a question rather than a ready fact.',
        },
      },
      'إسلاميات': {
        title: { ar: 'باب الخلق الحسن', en: 'The good-character door' },
        example: {
          ar: 'ثلاثة أبواب خلفها مواقف: طالب يساعد زميله، وطالب يقول الصدق، وطالب يبر والديه.',
          en: 'Three doors hiding situations: a student helping a classmate, a student telling the truth, a student honouring his parents.',
        },
        steps: {
          ar: 'يُفتح باب فيحكي الطالب الموقف ويسمّون الخلق. المفاجأة تحول درس الأخلاق إلى مواقف يكتشفونها بأنفسهم.',
          en: 'A door opens, a student narrates the situation and they name the character trait. The surprise turns the ethics lesson into situations they discover themselves.',
        },
      },
      'دراسات اجتماعية': {
        title: { ar: 'باب المدينة', en: 'The city door' },
        example: {
          ar: 'ثلاثة أبواب خلفها صور: الكعبة، وبرج المملكة، وشاطئ جدة، ويسأل: أي مدينة هذه؟',
          en: 'Three doors hiding pictures: the Kaaba, the Kingdom Tower and the Jeddah corniche, and he asks: which city is this?',
        },
        steps: {
          ar: 'الطالب يخمنون المدينة من الصورة بعد فتح الباب. كل مفاجأة مدينة جديدة من مدن وطنهم يتعرفون عليها باللعب.',
          en: 'Students guess the city from the picture after the door opens. Each surprise is another city of their country, met through play.',
        },
      },
    },
  },
  {
    id: 'debate',
    name: { ar: 'رأيك ضد رأيي', en: 'Your view vs mine' },
    principle: { ar: 'الاختلاف والجدل يجذب الانتباه، طالبان يمثلان الإجابات', en: 'Disagreement and debate draw attention: two students stand for the answers' },
    examples: {
      'رياضيات': {
        title: { ar: 'طريقتان للحل', en: 'Two ways to solve' },
        example: {
          ar: 'طالب يحل ٨ + ٥ بالعد على الأصابع، وآخر يكمل للعشرة: ٨ + ٢ + ٣.',
          en: 'One student solves 8 + 5 by counting on fingers, another makes ten: 8 + 2 + 3.',
        },
        steps: {
          ar: 'كل منهما يشرح طريقته والفصل يختار الأسرع. الاختلاف هنا ليس خطأ، بل درس في أن للمسألة أكثر من طريق.',
          en: 'Each explains his method and the class picks the faster one. The difference here is not a mistake but a lesson that a problem has more than one route.',
        },
      },
      'لغتي': {
        title: { ar: 'أيهما أجمل؟', en: 'Which is more beautiful?' },
        example: {
          ar: 'طالبان يمثلان جملتين: «الجو جميل» و«الجو رائع كالربيع»، وكل منهما يدافع عن جملته.',
          en: 'Two students stand for two sentences: "The weather is nice" and "The weather is lovely as spring", each defending his sentence.',
        },
        steps: {
          ar: 'الفصل يصوت للأجمل ويعلل. الجدل بين الجملتين يعلمهم أن اختيار الكلمة يغير قوة المعنى، وهو قلب درس التعبير.',
          en: 'The class votes for the better one and says why. The debate between the two sentences teaches that word choice changes the force of meaning, which is the heart of the expression lesson.',
        },
      },
      'إنجليزي': {
        title: { ar: 'Cats or dogs?', en: 'Cats or dogs?' },
        example: {
          ar: 'طالبان يمثلان: I like cats و I like dogs، وكل منهما يقول سببًا واحدًا بالإنجليزية.',
          en: 'Two students stand for "I like cats" and "I like dogs", each giving one reason in English.',
        },
        steps: {
          ar: 'الفصل ينضم للفريق الذي أقنعه. الاختلاف البسيط يدفع كل طالب لتكوين جملة إنجليزية برأيه هو.',
          en: 'The class joins the side that convinced them. A simple disagreement pushes every student to build an English sentence with their own opinion.',
        },
      },
      'علوم': {
        title: { ar: 'هل النبات حي؟', en: 'Is a plant alive?' },
        example: {
          ar: 'طالب يقول: النبات حي لأنه ينمو، وآخر يقول: ليس حيًا لأنه لا يتحرك.',
          en: 'One student says the plant is alive because it grows, another says it is not because it does not move.',
        },
        steps: {
          ar: 'كل فريق يجمع دليلًا من الدرس، ثم يحسم المعلم بخصائص الكائنات الحية. الجدل جعلهم يبحثون عن الدليل بأنفسهم.',
          en: 'Each side collects evidence from the lesson, then the teacher settles it with the characteristics of living things. The debate made them look for the evidence themselves.',
        },
      },
      'إسلاميات': {
        title: { ar: 'من الأقوى؟', en: 'Who is stronger?' },
        example: {
          ar: 'طالب يقول: القوي من يغلب الناس، وآخر: القوي من يملك نفسه عند الغضب.',
          en: 'One student says the strong one is who defeats people, another says it is who controls himself when angry.',
        },
        steps: {
          ar: 'يستمع الفصل ثم يقرأ المعلم الحديث الشريف ويحسم. رأي ضد رأي جعل الحديث يصلهم إجابة عن جدلهم هم.',
          en: 'The class listens, then the teacher reads the hadith and settles it. A view against a view made the hadith arrive as the answer to their own argument.',
        },
      },
      'دراسات اجتماعية': {
        title: { ar: 'المدينة أم القرية؟', en: 'City or village?' },
        example: {
          ar: 'طالب يدافع عن السكن في المدينة، وآخر عن القرية، وكل منهما يذكر ميزتين.',
          en: 'One student defends living in the city, another in the village, each giving two advantages.',
        },
        steps: {
          ar: 'الفصل يصوت بعد سماع الطرفين، ثم يلخص المعلم مميزات كل منهما. المقارنة بالجدل أثبت من قائمة يحفظونها.',
          en: 'The class votes after hearing both sides, then the teacher sums up the advantages of each. A comparison made through debate sticks better than a list to memorise.',
        },
      },
    },
  },
];

/* ترتيب المحفزات في العرض: الفضول، الغموض، التوقع، خالف تعرف، الحركي، المفاجأة، رأيك ضد رأيي */
export const TRIGGER_ORDER = TRIGGER_EXAMPLES.map((t) => t.id);
export const PHASE_ORDER = ['open', 'rehook', 'refocus'];

/** المحفزات التي اختارها المعلم في المراحل، بترتيب المراحل ثم ترتيب المحفزات. `only` يحصر في مرحلة واحدة. */
export function chosenTriggerIds(phases, { only = '' } = {}) {
  const ids = [];
  const list = only ? [only] : PHASE_ORDER;
  for (const p of list) {
    const v = phases && Array.isArray(phases[p]) ? phases[p] : [];
    for (const id of v) if (TRIGGER_ORDER.includes(id) && !ids.includes(id)) ids.push(id);
  }
  return ids.length ? ids : TRIGGER_ORDER.slice();
}

export const EXAMPLES_END_AR = '———— الأمر الأصلي كما أرسله المعلم (يُقرأ مع الأمثلة أعلاه) ————';
const HEAD_AR = [
  'أمثلة المحفزات السبعة في كل مادة (من محاضرة المعلم إسماعيل مصطفى «جذب الانتباه وإعادة التركيز»):',
  'لكل محفز مثال واقعي في كل مادة ومعه خطوات تنفيذه في الحصة. الغرض أن تتصور كيف يطبق المحفز في مادة هذا الدرس، ثم تبني مثيله من محتوى الدرس نفسه بنفس خطوات التنفيذ.',
  'قاعدة ملزمة: هذه الأمثلة ليست محتوى الدرس. لا تدخل الخطة رقمًا أو نصًا أو اسم قصة من مثال لمادتك ولا من مادة أخرى إلا إذا ورد في ملف الدرس.',
  'المسموح هو شكل التنفيذ وخطواته: إن ناسب درسك مثالُ مادتك فاستخدم أداته نفسها (ظرف أو صندوق أو باب أو بطاقة أو حركة) واملأها بمحتوى درسك أنت، وغيّر موضوعه حتى لا تتكرر الخطة نفسها كل مرة.',
];
const HEAD_EN = [
  'Examples of the seven triggers in every subject (from the teacher\'s lecture "Grabbing attention and regaining focus"):',
  'Each trigger has a real example in every subject with the steps of running it in class. The point is to picture how the trigger works in this lesson\'s subject, then build its like from this lesson\'s own content with the same execution steps.',
  'Binding rule: these examples are not lesson content. Do not put a number, a text or a story name from your subject\'s example, or from another subject\'s, into the plan unless it appears in the lesson file.',
  'What you may carry over is the shape of the execution and its steps: if your subject\'s example fits the lesson, use the same device (an envelope, a box, a door, a card, a movement) and fill it with your own lesson content, changing its topic so the same plan does not repeat.',
];

/**
 * كتلة الأمثلة التي تُحقن في الخطة والبرومبتات.
 * breadth = 'all': كل المواد الست بمثالها وخطواتها (لخطة الدرس).
 * breadth = 'focus': مادة الدرس بمثالها وخطواتها، ثم عناوين أمثلة المواد الأخرى (لبقية البرومبتات).
 * مادة بلا مثال في العرض (مهارات رقمية / أخرى): مثالان من مواد أخرى بخطواتهما مع تنبيه القياس.
 */
export function triggerExamplesBlock({ subject = '', triggerIds = [], lang = 'ar', breadth = 'all', mode = '' } = {}) {
  const en = lang === 'en';
  const L = en ? 'en' : 'ar';
  const ids = (triggerIds && triggerIds.length ? triggerIds : TRIGGER_ORDER).filter((id) => TRIGGER_ORDER.includes(id));
  const items = ids.map((id) => TRIGGER_EXAMPLES.find((t) => t.id === id)).filter(Boolean);
  if (!items.length) return '';
  const key = deckSubject(subject);
  const out = [...(en ? HEAD_EN : HEAD_AR)];
  if (mode === 'online') {
    out.push(en
      ? '- Online lesson: replace every hands-on device in these examples (a box, an envelope, a card, moving around the room) with a digital one (a slide, a poll, the chat, a shared screen, a movement in front of the camera), and never ask students to bring a physical object.'
      : '- حصة أونلاين: استبدل كل أداة ملموسة في هذه الأمثلة (صندوق، ظرف، بطاقة، تنقل في الفصل) بأداة رقمية (شريحة، استطلاع، الدردشة، الشاشة المشتركة، حركة أمام الكاميرا)، ولا تطلب من الطالب إحضار أداة ملموسة.');
  }
  if (!key) {
    out.push(en
      ? '- The lecture has no example for this lesson\'s subject: read the examples below for their execution steps only and derive the like for this subject from the lesson\'s own content. Never mention the example\'s topic or its elements (a plant, ice, a map, a door, an envelope) in this subject.'
      : '- لا يوجد في المحاضرة مثال لمادة هذا الدرس، فاقرأ الأمثلة التالية كمقياس وقِس عليها مثيلها في هذه المادة بالقياس.');
  }
  const names = { 'رياضيات': 'Maths', 'لغتي': 'Arabic (Lughati)', 'إنجليزي': 'English', 'علوم': 'Science', 'إسلاميات': 'Islamic Studies', 'دراسات اجتماعية': 'Social Studies' };
  const subjLabel = (s) => (en ? names[s] || s : s);
  items.forEach((t, i) => {
    const num = en ? String(i + 1) : ('١٢٣٤٥٦٧'[i] || String(i + 1));
    out.push('');
    out.push(en ? `${num}) ${t.name.en} — ${t.principle.en}` : `${num}) ${t.name.ar} — ${t.principle.ar}`);
    const line = (label, e) => (en
      ? `- ${label}: «${e.title.en}» ${e.example.en} Execution steps: ${e.steps.en}`
      : `- ${label}: «${e.title.ar}» ${e.example.ar} خطوات التنفيذ: ${e.steps.ar}`);
    if (breadth === 'all') {
      for (const s of DECK_SUBJECTS) {
        const e = t.examples[s];
        if (!e) continue;
        out.push(line(subjLabel(s) + (s === key ? (en ? ' (this lesson\'s subject)' : ' (مادة هذا الدرس)') : ''), e));
      }
      return;
    }
    if (key && t.examples[key]) {
      out.push(line(subjLabel(key) + (en ? ' (this lesson\'s subject)' : ' (مادة هذا الدرس)'), t.examples[key]));
      const others = DECK_SUBJECTS.filter((s) => s !== key && t.examples[s]).map((s) => `${subjLabel(s)} «${t.examples[s].title[L]}»`);
      if (others.length) out.push(en ? `- Its example in the other subjects: ${others.join('; ')}` : `- مثاله في المواد الأخرى: ${others.join('؛ ')}`);
    } else {
      out.push(en
        ? '- The lecture has no example for this subject, so take these two and derive the like for this lesson by analogy:'
        : '- لا يوجد مثال لهذه المادة في المحاضرة، فخُذ هذين المثالين لخطوات التنفيذ فقط، وقِس عليهما مثيلًا لهذا الدرس بمحتواه: ممنوع ذكر موضوع المثال أو عناصره (نبتة، ثلج، خريطة، باب، ظرف) في مادة هذا الدرس.');
      for (const s of DECK_SUBJECTS.filter((x) => t.examples[x]).slice(0, 2)) out.push(line(subjLabel(s), t.examples[s]));
    }
  });
  return out.join('\n');
}
