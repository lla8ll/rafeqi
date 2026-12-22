import { describe, it, expect } from 'vitest'
import {
  parseQuantity, formatQuantity, scaleQuantity, parseIngredientLine,
  recipeIngredients, recipeSteps, recipeTotalTime, buildRecipeFields,
  searchRecipes, shoppingAdditions, extractTimers, formatRecipeText, formatIngredient,
} from './recipesLogic.js'

describe('قراءة الكميات', () => {
  it('كسور وأعداد مختلطة وعشرية بأرقام لاتينية وعربية', () => {
    expect(parseQuantity('1/2')).toBe(0.5)
    expect(parseQuantity('١/٤')).toBe(0.25)
    expect(parseQuantity('1 1/2')).toBe(1.5)
    expect(parseQuantity('0.75')).toBe(0.75)
    expect(parseQuantity('١٫٥')).toBe(1.5)
    expect(parseQuantity('½')).toBe(0.5)
    expect(parseQuantity('2')).toBe(2)
  })
  it('كلمات عربية', () => {
    expect(parseQuantity('نصف')).toBe(0.5)
    expect(parseQuantity('ربع')).toBe(0.25)
    expect(parseQuantity('ثلاثة أرباع')).toBe(0.75)
    expect(parseQuantity('١ ونصف')).toBe(1.5)
  })
  it('يرفض الفارغ وغير الرقمي', () => {
    expect(parseQuantity('')).toBeNull()
    expect(parseQuantity('قليل')).toBeNull()
    expect(parseQuantity(0)).toBeNull()
  })
})

describe('صياغة الكميات بالعربية', () => {
  it('كسور صحيحة بصياغة عربية', () => {
    expect(formatQuantity(0.5)).toBe('نصف')
    expect(formatQuantity(0.25)).toBe('ربع')
    expect(formatQuantity(0.75)).toBe('ثلاثة أرباع')
    expect(formatQuantity(1.5)).toBe('١ ونصف')
    expect(formatQuantity(2.25)).toBe('٢ وربع')
    expect(formatQuantity(3)).toBe('٣')
    expect(formatQuantity(1 / 3)).toBe('ثلث')
  })
})

describe('مضاعفة المقادير بالحصص', () => {
  it('من ٤ حصص إلى ٢: الكوب يصير نصفًا', () => {
    expect(scaleQuantity(1, 4, 2)).toBe(0.5)
    expect(formatIngredient({ qty: 1, unit: 'كوب', name: 'دقيق' }, 4, 2)).toBe('نصف كوب دقيق')
  })
  it('من ٤ إلى ٦: نصف كوب يصير ثلاثة أرباع', () => {
    expect(formatIngredient({ qty: 0.5, unit: 'كوب', name: 'سكر' }, 4, 6)).toBe('ثلاثة أرباع كوب سكر')
  })
  it('من ٢ إلى ٥: ربع كوب يصير ٥/٨ بصياغة مقربة لا كسر خاطئ', () => {
    expect(scaleQuantity(0.25, 2, 5)).toBeCloseTo(0.625)
    expect(formatQuantity(0.625)).toBe('٠٫٦٣')
  })
  it('دون كمية يبقى الاسم وحده', () => {
    expect(formatIngredient({ qty: null, unit: '', name: 'ملح حسب الذوق' }, 4, 8)).toBe('ملح حسب الذوق')
  })
})

describe('توافق الوصفات القديمة', () => {
  const legacy = {
    id: 'x', title: 'كبسة دجاج', time: '60', servings: '5', photoId: null,
    ingredients: 'دجاج\n٢ كوب رز بسمتي\nنصف كوب زيت', steps: 'حمّر البصل.\nأضف الرز.',
  }
  it('يحلّل المكونات النصية القديمة دون فقد', () => {
    expect(recipeIngredients(legacy)).toEqual([
      { qty: null, unit: '', name: 'دجاج' },
      { qty: 2, unit: 'كوب', name: 'رز بسمتي' },
      { qty: 0.5, unit: 'كوب', name: 'زيت' },
    ])
    expect(recipeSteps(legacy)).toEqual(['حمّر البصل.', 'أضف الرز.'])
    expect(recipeTotalTime(legacy)).toBe(60)
  })
  it('الحفظ يكتب الحقول الجديدة والقديمة معًا', () => {
    const f = buildRecipeFields({
      title: 'شوربة', prepTime: '10', cookTime: '30', servings: '4',
      tags: 'فطور، سريع', favorite: true,
      ingredientsList: [{ qty: '1/2', unit: 'كوب', name: 'عدس' }, { qty: '', unit: '', name: 'كمون' }],
      stepsList: ['اغسل العدس', 'اسلقه ٢٠ دقيقة'],
    })
    expect(f.time).toBe('40')
    expect(f.ingredients).toBe('نصف كوب عدس\nكمون')
    expect(f.steps).toBe('اغسل العدس\nاسلقه ٢٠ دقيقة')
    expect(f.tags).toEqual(['فطور', 'سريع'])
    expect(f.favorite).toBe(true)
    // وقراءتها من جديد تعطي نفس المقادير
    expect(recipeIngredients(f)).toEqual([
      { qty: 0.5, unit: 'كوب', name: 'عدس' },
      { qty: null, unit: '', name: 'كمون' },
    ])
  })
  it('سطر بلا كمية لا يُفسَّر خطأ', () => {
    expect(parseIngredientLine('بهارات كبسة')).toEqual({ qty: null, unit: '', name: 'بهارات كبسة' })
  })
})

describe('بحث بالمكوّن والوسم والمفضلة', () => {
  const rs = [
    { id: '1', title: 'بان كيك', tags: ['فطور', 'سريع'], favorite: true, ingredientsList: [{ qty: 1, unit: 'كوب', name: 'دقيق' }] },
    { id: '2', title: 'كيكة تمر', tags: ['حلويات'], ingredients: 'تمر\nدقيق' },
  ]
  it('بالمكوّن', () => expect(searchRecipes(rs, { query: 'تمر' }).map((r) => r.id)).toEqual(['2']))
  it('بالوسم', () => expect(searchRecipes(rs, { tag: 'فطور' }).map((r) => r.id)).toEqual(['1']))
  it('مفضلة فقط', () => expect(searchRecipes(rs, { favoritesOnly: true }).map((r) => r.id)).toEqual(['1']))
  it('همزة/تاء مربوطة لا تعيق البحث', () => expect(searchRecipes(rs, { query: 'كيكه' }).map((r) => r.id)).toEqual(['2']))
})

describe('إضافة المقادير لقائمة التسوق دون تكرار', () => {
  const ings = [
    { qty: 1, unit: 'كوب', name: 'دقيق' },
    { qty: 2, unit: 'حبة', name: 'بيض' },
    { qty: 1, unit: 'كوب', name: 'دقيق' },
    { qty: null, unit: '', name: 'حليب' },
  ]
  it('يتخطى الموجود غير المشترى ويدمج تكرار الوصفة', () => {
    const { additions, skipped } = shoppingAdditions(ings, [{ name: 'بيض', done: false }], 2, 4)
    expect(additions).toEqual([
      { name: 'دقيق', qty: '٢ كوب' },
      { name: 'حليب', qty: '' },
    ])
    expect(skipped).toEqual(['بيض'])
  })
  it('المشترى سابقًا (done) يُضاف من جديد لأنه لم يعد في القائمة الفعلية', () => {
    const { additions } = shoppingAdditions(ings, [{ name: 'بيض', done: true }])
    expect(additions.map((a) => a.name)).toContain('بيض')
  })
  it('مطابقة الاسم رغم الهمزة والتاء المربوطة', () => {
    const { additions, skipped } = shoppingAdditions([{ qty: 1, unit: '', name: 'جبنة' }], [{ name: 'جبنه', done: false }])
    expect(additions).toEqual([])
    expect(skipped).toEqual(['جبنة'])
  })
})

describe('مؤقّتات الخطوات', () => {
  it('يستخرج الدقائق بأرقام عربية ولاتينية', () => {
    expect(extractTimers('اتركه على نار هادئة ٢٥ دقيقة')).toEqual([{ seconds: 1500, label: '٢٥ دقيقة' }])
    expect(extractTimers('اخبز 10 دقائق ثم اقلبه')).toEqual([{ seconds: 600, label: '١٠ دقائق' }])
  })
  it('نصف ساعة وساعة وربع وثوانٍ', () => {
    expect(extractTimers('ينقع نصف ساعة')[0].seconds).toBe(1800)
    expect(extractTimers('يُطهى ساعة وربع')[0].seconds).toBe(4500)
    expect(extractTimers('اخفق 30 ثانية')[0].seconds).toBe(30)
  })
  it('خطوة بلا وقت لا مؤقّت لها', () => {
    expect(extractTimers('قطّع الخضار وتبّلها')).toEqual([])
  })
})

describe('نص المشاركة', () => {
  it('منسّق بالمقادير المضاعفة والخطوات المرقمة', () => {
    const r = {
      title: 'بان كيك', prepTime: '5', cookTime: '10', servings: '2', tags: ['فطور'],
      ingredientsList: [{ qty: 1, unit: 'كوب', name: 'دقيق' }],
      stepsList: ['اخلط', 'اقلِ دقيقتين'],
    }
    const t = formatRecipeText(r, 1)
    expect(t).toContain('🍲 بان كيك')
    expect(t).toContain('- نصف كوب دقيق')
    expect(t).toContain('١. اخلط')
    expect(t).toContain('#فطور')
  })
})
