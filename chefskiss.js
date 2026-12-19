/* ============================================================
   Foodies : l'univers des plats, snacks, desserts et sauces.
   Même concept que Shakies : recette au hasard à l'accueil, suggestions
   dans la barre latérale, recettes, favoris et courses partagés.
   Les données viennent de chefskiss-data.js (window.CK), chefskiss-data2.js (window.CK2) et chefskiss-data3.js
   (window.CK3 : boulangerie, pâtisserie et recettes de fête ; window.CK_FETES : occasions des recettes existantes).
   Ce fichier = le modèle (classement, décor, illustration, photos). Vues : js/views/*.js ;
   courses : js/shop-model.js. Dépend de js/core.js et js/shakies.js (uid, INK, mixHex…).
   ============================================================ */

const CK_TYPES = { // types d'origine (servent seulement à choisir l'illustration)
  Meal:{icon:"🍲"}, Snack:{icon:"🥟"}, Dessert:{icon:"🍰"}, Breakfast:{icon:"🥞"}, Side:{icon:"🥗"}, Sauce:{icon:"🫙"},
};

/* ---------- Classement : groupes et sous-types ---------- */
// Chaque groupe : [libellé, icône, singulier, sous-types [clé, libellé, icône, regex sur le nom]] ; le dernier sous-type sans regex = « autres »
const CK_GROUPS = {
  plat:  ["Plats","🍲","Plat",[
    ["soupe","Soupes","🍜",/soupe|harira|velout|bouillon|potage|ramen|ph[ởo]\b|pho |laksa|minestrone|gaspacho|gazpacho|borscht|congee|jook|pozole|ribollita|bouillabaisse|miso|tom yum|tom kha|[cç]orbas|ajo blanco|pasta e fagioli|consomm/i],
    ["fastfood","Fast food","🍔",/burger|sandwich|b[aá]nh m[iì]|croque|hot.?dog|kebab|shawarma|gyros|souvlaki|wrap|tacos?\b|taco |birria|burrito|quesadill|nacho|fajita|enchilad|tostada|taquito|flauta|pizza|calzone|pide|piadina|panini|bagnat|arepa|poutine|sabich|arayes|chicken|karaage|g[eé]n[eé]ral tao|cordon bleu|katsu sando|fish|nuggets|chilaquiles/i],
    ["pates","Pâtes","🍝",/p[aâ]tes|pasta|conchiglion|spaghett|lasagn|penne|fettucc|tagliatell|linguine|bucatini|pappardelle|macaroni|ravioli|gnocchi|gnudi|cannelloni|tortellini|orecchiette|rigatoni|cacio|carbonara|bolognese|amatriciana|puttanesca|arrabbiata|alfredo|pastitsio|mac ?(&|and|n) ?cheese|ravioles/i],
    ["nouilles","Nouilles","🥢",/nouille|noodle|udon|soba|yakisoba|japchae|pad thai|pad see|bo bun|vermicelle|mian\b|dan dan|chow mein|lo mein|tteokbokki|biang/i],
    ["riz","Riz","🍚",/\briz\b|risotto|paella|bibimbap|nasi|donburi|katsudon|oyakodon|pilaf|koshari|mjadra|biryani|kare raisu|onigiri|sushi|kimbap|poke|fried rice|khao|spanakorizo/i],
    ["mijote","Curry & mijotés","🍛",/curry|saag|paneer|bhaji|gigantes|plaki|rajma|masala|korma|tikka|massaman|panang|phanaeng|\bdal\b|dahl|chana|aloo gobi|tajine|tagine|bourguignon|blanquette|daube|rago[uû]t|mijot|chili|cassoulet|navarin|osso|carbonnade|stroganoff|goulash|coq au vin|rougail|yassa|mole\b|\bcari\b|massal|civet|barbacoa|cochinita|carnitas|couscous|choucroute|pot-au-feu|fricass|basquaise|brais|confit|kleftiko|foul|fasolakia|briam|ratatouille|caponata|imam|shakshuka|chakchouka|mapo|porc au caramel|thit kho|bœuf aux carottes|boeuf aux carottes|lathera/i],
    ["four","Gratins & tartes","🧀",/gratin|clafoutis|parmentier|moussaka|quiche|tarte|tourte|souffl|tartiflette|flammekueche|pissaladi|aligot|parmigiana|endives|tian|r[oô]ti|en crapaudine|lasagnes v|fondue|raclette|fondant sal/i],
    ["salade","Salades & bowls","🥗",/salade|bowl|tabou|fattoush|caprese|ceviche|aguachile|tartare|carpaccio|tataki|gado|som tum|ni[cç]oise|panzanella|vitello|esquites|goma-ae/i],
    ["oeufs","Œufs","🍳",/(^|[^b])[oœ]uf|omelette|huevos|tamagoyaki|frittata|kuku|brouillade|tortilla de patatas|brik/i],
    ["galette","Galettes & farcis","🫓",/galette|cr[eê]pe|jianbing|man.ouch|b[aá]nh x[eè]o|farci|mahshi|chiles|dolma|fatteh|rouleaux|bharta/i],
    ["viande","Viandes & poissons","🍗",/fritto|brochette|kefta|steak|escalope|c[oô]te|grill|plancha|teriyaki|tonkatsu|cotoletta|milanese|saltimbocca|piccata|meuni[eè]re|moules|crevette|saint-jacques|st-jacques|gambas|poisson|saumon|thon|cabillaud|sole|poulet|b[oœ]uf|porc|canard|agneau|veau|tandoori|bulgogi|yakitori|satay|chich|polpette|keftedes|boulettes|laqu[eé]|kung pao|gong bao|aigre-doux|sweet and sour|tofu|seitan|tempeh/i],
    ["autre","Autres plats","🍽️"]]],
  snack: ["Snacks & entrées","🥟","Snack",[
    ["vapeur","Bao, raviolis & dim sum","🥟",/gyoza|wonton|dim sum|siu mai|har gow|jiaozi|xiao long|\bbao\b|baozi|\bpao\b|raviol|dumpling|manti|b[aá]nh cu[oố]n|b[aá]nh bao|zongzi|momo|shish barak|bouchons?\b/i],
    ["friture","Fritures & beignets","🍤",/nems?\b|samou?ss?a|accras?\b|bonbons? piment|beignet|bhaji|croquet|korokke|arancini|suppl[iì]|falafel|tempura|takoyaki|wu gok|pakora|fritto|ebi fry|tofu tod|chả giò|cigare|frites|patatas|batata|aloo tikki|kibbeh|wings|ailes/i],
    ["feuillete","Feuilletés & galettes","🥙",/b[öo]rek|chausson|empanada|tiropita|spanakopita|feuillet|galette|cr[eê]pe|pancake|okonomiyaki|jianbing|cong you|g[öo]zleme|man.ouch|fatayer|quesadilla|arepa|b[aá]nh x[eè]o|b[aá]nh kh[oọ]t|karipap|goug[eè]re|p[aã]o de queijo|naan|socca|pide|blini|kartoffelpuffer|gui cai|humitas|tamales/i],
    ["dip","Dips & tartinades","🥣",/houmous|hummus|baba|tzatziki|guacamole|\bdip\b|tapenade|tarama|labneh|muhammara|caviar|ktipiti|tirokafteri|skordalia|queso|melitzano|zaalouk|pico de gallo|salsa|trempette/i],
    ["street","Street food & sandwichs","🌯",/crostini|croque|b[aá]nh m[iì]|nachos|tostada|taquito|arayes|sandwich|bruschetta|toast|elotes|yakitori|satay|brochette|tteokkochi|karaage|dakgangjeong|chicken|wings|saganaki|halloumi|pissaladi|focaccia|pizza|tacos|hot.?dog|yakisoba/i],
    ["froid","Rouleaux & bouchées froides","🍙",/rouleaux|tamagoyaki|onigiri|kimbap|gimmari|maki|sushi|ceviche|tartare|edamame|crackers|chips|pois chiches r[oô]tis|tofu|concombre|terrine|foie gras|verrine|roul[eé]s/i],
    ["autre","Autres snacks","🥨"]]],
  sucre: ["Sucré","🍰","Sucré",[
    ["gateaux","Gâteaux & biscuits","🎂",/g[aâ]teau|cake|cheesecake|brownie|cookie|clafoutis|fondant|biscuit|sabl[eé]|cantuccini|amaretti|langues? de chat|energy|barres?|truffe|halva|basbousa|namoura|tres leches|torta|crumble|mendiant/i],
    ["petitdej","Crêpes, gaufres & petit-déj","🥞",/pain perdu|cr[eê]pe|gaufre|pancake|dorayaki|beignet|churros|loukoumad|zeppole|\bbao\b|\bpao\b|nai wong|muffin|chausson|bougatsa|granola|porridge|bowl|toast|tartine|scone|b[aá]nh bao/i],
    ["cremes","Crèmes & desserts frais","🍮",/mousse|cr[eè]me|panna|pudding|riz au lait|flan|zabaione|sabayon|[iî]le flottante|affogato|sorbet|glace|verrine|chia|sago|tiramisu|mochi|tao sa|haricots rouges|sticky|perles|skyr|yaourt/i]]],
  boulangerie: ["Boulangerie","🥐","Boulangerie",[
    ["brioche","Brioches & pains sucrés","🍞",/brioche|panettone|stollen|pains? au (beurre|lait)|couronne|kringle/i],
    ["viennoiserie","Viennoiseries","🥐",/croissant|chocolatine|pains? (au chocolat|aux raisins)|kouign|cinnamon|roul[eé]s|chinois/i],
    ["pain","Pains & focaccias","🥖"]]],
  patisserie: ["Pâtisserie","🧁","Pâtisserie",[
    ["choux","Choux & éclairs","🍩",/choux|[eé]clair|paris-brest|profiterole|chouquette|zeppole|croquembouche|religieuse|saint-honor/i],
    ["tartes","Tartes & galettes","🥧",/tarte(?! trop)|tatin|tourte|galette des rois|pithivier|amandine|nata|dan tat|torta della nonna/i],
    ["orient","Pâtisseries d'Orient & d'ailleurs","🍯",/baklava|knafeh|galaktobour|halawet|ma.amoul|cannoli|portokalopita|kata[iï]f/i],
    ["petits","Petits gâteaux","🍪",/macaron|financier|madeleine|canel[eé]|\bfar\b/i],
    ["entremets","Entremets & gâteaux de fête","🎂"]]],
  accomp:["Accompagnements","🥗","Accompagnement",[
    ["feculent","Féculents","🥔",/frites|pur[eé]e|riz|pommes? de terre|polenta|gratin dauphinois|aligot|patatas|sarladaise|gnocchi|semoule|boulgour|quinoa|lentilles|haricots|pois chiches|refritos/i],
    ["dip","Dips & tartinades","🥣",/houmous|hummus|baba|tzatziki|guacamole|\bdip\b|tapenade|tarama|labneh|muhammara|caviar/i],
    ["legume","Légumes & salades","🥦",/l[eé]gume|salade|taboul|gaspacho|gazpacho|dolma|blette|gratin|chou|kimchi|edamame|[eé]pinard|courgette|aubergine|haricots verts|carotte|brocoli|ratatouille|caponata|champignon|poivron|concombre/i],
    ["autre","Autres","🍽️"]]],
  sauce: ["Sauces","🫙","Sauce",[
    ["dip","Dips & tartinades","🥣",/houmous|hummus|baba|tzatziki|guacamole|dip|tapenade|tarama|labneh|muhammara|caviar|ktipiti|tirokafteri|skordalia|queso|toum|a[iï]oli|melitzano|zaalouk|pico de gallo|crema/i],
    ["huile","Huiles, pâtes & condiments","🌶️",/huile|oil|harissa|pesto|chili|piment|beurre|confit|kimchi|p[aâ]te|tao sa|ketchup|moutarde|macha/i],
    ["sauce","Sauces","🫙"]]],
};
// ordre de recherche des sous-types (le premier qui correspond gagne) et sous-type par défaut
const CK_MATCH = {sucre:{order:["petitdej","gateaux","cremes"], fallback:"gateaux"},
  patisserie:{order:["choux","tartes","orient","petits","entremets"], fallback:"entremets"}};
// Boulangerie et Pâtisserie : groupes à part, au même niveau que Plats, Snacks, Sucré… Règles déterministes sur le titre,
// appliquées seulement aux recettes classées Sucré ou Accompagnements (jamais à un plat, un snack ou une sauce,
// ni à une recette dont le type a été choisi à la main, grpSel) :
//  - Pâtisserie (testée d'abord, depuis Sucré) : gâteaux élaborés, tartes sucrées, entremets, choux, pâtisseries d'Orient ;
//  - Boulangerie (depuis Sucré ou Accompagnements) : pains, viennoiseries, brioches, focaccias, pains réunionnais.
const CK_PATIS=/tarte|tatin|tourte|galette des rois|pithivier|macaron|[eé]clair|choux|paris-brest|profiterole|chouquette|mille-feuille|op[eé]ra|fraisier|entremets|trop[eé]zienne|\bbaba\b|savarin|canel[eé]|financier|madeleine|cannoli|baklava|knafeh|galaktobour|past[eé]is|nata|dan tat|\bfar\b|pavlova|meringu|amandine|charlotte|b[uû]che|ma.amoul|portokalopita|torta della nonna|halawet|zeppole|croquembouche|religieuse|saint-honor|layer cake|number cake|for[eê]t.noire|g[aâ]teau d.anniversaire/i;
const CK_BOUL=/croissant|chocolatine|pains? (au chocolat|aux raisins|au beurre|au lait|bouchon|de mie|de campagne|complet|pita)|brioche(?!s? vapeur)|kouign|cinnamon|focaccia|ciabatta|baguette|fougasse|bagel|\bnaan\b|panettone|stollen|couronne des rois/i;
const CK_SWEET=/cookie|g[aâ]teaux?\b(?! de riz)|\bcake|muffins?\b(?! sal| anglais)|brownie|pancakes?\b(?! sal| japonais|\/pizza)|cr[eê]pes?\b(?! sal| compl| bretonne| sarrasin| forest| [aà] la ciboule| chinoise| vietnam| croustillante| turque)|gaufre|cantuccini|amaretti|langues? de chat|biscuit|sabl[eé]s|bougatsa|churros|beignets? (?!d.oignon)|loukoumad|energy|barres?|granola|porridge|chia|pudding|brioche(?!s? vapeur)|croissant|chocolat|cinnamon|kouign|pain perdu|dorayaki|mochi|tao sa|haricots rouges douce|sago|sticky|nai wong|confiture|caramel|baklava|halva|truffe|madeleine|financier|canel|chouquette|zeppole|knafeh|ma.amoul|basbousa|skyr bowl|pomme r[oô]tie|tiramisu|sorbet|panna|mousse|smoothie bowl/i;
const CK_MEAT=/rag[uù]|bolognese|bolognaise|carbonara|amatriciana|poulet|volaille|b[oœ]uf|porc|veau|agneau|mouton|canard|dinde|lardon|jambon|bacon|saucisse|chorizo|guanciale|pancetta|prosciutto|salami|merguez|viande|hach[eé]|magret|g[eé]sier|foie|poisson|saumon|thon|cabillaud|crevette|gambas|moules?|palourde|vongole|calamar|poulpe|anchois|sardine|crabe|homard|fruits de mer|sauce (de )?poisson|nuoc|n[ưu][oớ]c m[aắ]m|fish sauce|hu[iî]tre|g[eé]latine|bouillon de (poulet|b[oœ]uf|volaille|viande)|fond de (veau|volaille)|tarama|[oœ]ufs de|bonite|dashi|katsuobushi|escargot|lapin|caille|char siu|saindoux|graisse (de canard|d.oie)|mo[eë]lle(?!ux)|kefta|morue|saint-jacques|st-jacques|chair|ribs|travers|oxtail|lamb|chicken|beef|pork|shrimp|bœuf|steak|escalope|côte|cuisse|pilon|blanc de/i;
const CK_ANIMAL=/\blait\b(?! de coco| d.amande| d.avoine| de soja| de riz| v[eé]g[eé]tal| de noisette)|beurre(?! de cacahu| d.amande| de cajou| de noix| de s[eé]same)|cr[eè]me(?! de coco| v[eé]g[eé]tale| de soja)|fromage|yaourt|yogourt|[oœ]ufs?\b|jaunes? d|blancs? d|miel|mozzarella|parmesan|parmigiano|pecorino|feta|ricotta|mascarpone|ghee|paneer|halloumi|ch[eè]vre|cheddar|emmental|gruy|comt[eé]|skyr|lait concentr|cream cheese|labneh|burrata|gorgonzola|reblochon|raclette|ricotta|beurre clarifi/i;
function ckClassify(r){
  const title=r.n, ings=r.i.map(x=>x[0]).join(" | ");
  let grp;
  // Ordre : type choisi à la main (recette perso / modifiée), puis types d'origine Dessert et Sauce,
  // puis déduction par le titre. (Avant, Dessert et Sauce étaient écrasés par la dernière branche : 50 sauces
  // et 30 desserts devenaient des « plats » et pouvaient être tirés au menu.)
  if(r.grpSel && CK_GROUPS[r.grpSel]) grp=r.grpSel;
  else if(r.ty==="Dessert") grp="sucre";
  else if(r.ty==="Sauce") grp="sauce";
  else if(r.ty==="Side") grp=CK_SWEET.test(title)?"sucre":"accomp";
  else if(r.ty==="Snack"||r.ty==="Breakfast") grp=CK_SWEET.test(title)?"sucre":(r.ty==="Snack"?"snack":"plat");
  else grp=CK_SWEET.test(title)&&!/poulet|porc|b[oœ]uf/i.test(title)?"sucre":"plat";
  if(!r.grpSel || !CK_GROUPS[r.grpSel]){
    if(grp==="sucre" && CK_PATIS.test(title)) grp="patisserie";
    else if((grp==="sucre"||grp==="accomp") && CK_BOUL.test(title) && !/salade/i.test(title)) grp="boulangerie";
  }
  const subs=CK_GROUPS[grp][3], rule=CK_MATCH[grp];
  const ordered = rule ? rule.order.map(k=>subs.find(s=>s[0]===k)) : subs;
  const hit = ordered.find(s=>s[3]&&s[3].test(title));
  const sub = hit ? hit[0] : (rule ? rule.fallback : subs[subs.length-1][0]);
  const vegTitle=/v[eé]g[eé]|vegan|chay\b|jay\b|sin carne/i.test(title);
  const veg = vegTitle || !CK_MEAT.test(ings+" | "+title.replace(/\(.*?\)/g,""));
  const vegan = veg && !CK_ANIMAL.test(ings);
  return {grp, sub, veg, vegan};
}
const ckSubInfo = r => CK_GROUPS[r.grp][3].find(s=>s[0]===r.sub);
const CK_CUISINES = {
  "Français":{icon:"🥖",c:["#dbe7ff","#3d5a9e"]}, "Italien":{icon:"🍝",c:["#e3f4d7","#c8372d"]},
  "Asiatique":{icon:"🥢",c:["#ffe1d6","#c0392b"]}, "Mexicain":{icon:"🌮",c:["#ffe8c2","#2f9e44"]},
  "Méditerranéen":{icon:"🫒",c:["#e9f0d2","#3f7cac"]}, "Américain":{icon:"🍔",c:["#ffe3e3","#1c4e9e"]},
  "Créole":{icon:"🌴",c:["#fff0c2","#e8590c"]}, "Autre":{icon:"🌍",c:["#efe6dc","#8a5a3c"]},
};
const CK_DIFF = {"Rapide/Facile":{icon:"⚡",label:"Rapide"}, "Typique/Traditionnel":{icon:"🏡",label:"Classique"}, "Exceptionnel/Fête":{icon:"🎉",label:"Élaboré"}};
const CK_COOK = {"Four":"🔥","Poêle & gril":"🍳","Wok":"🥘","Casserole":"🫕","Mijoté":"🍲","Vapeur":"♨️","Friture":"🍟","Sans cuisson":"❄️","Mixeur":"🌀","Autre":"🍽️"};

// Emoji et couleur de nourriture déduits du nom de la recette
const CK_EMO = [
 [/pizza|calzone|pide|man.ouch|flammekueche|pissaladi/i,"🍕"],[/burger/i,"🍔"],[/taco|birria|quesadill|enchilad|fajita|burrito|tostada|taquito|flauta|nachos/i,"🌮"],
 [/ramen|ph[ởo]\b|laksa|udon|soba|nouille|noodle|mian|yakisoba|japchae|pad thai|pad see|bo bun/i,"🍜"],[/soupe|velout|bouillon|minestrone|gaspacho|gazpacho|borscht|congee|pozole|ribollita|bouillabaisse|miso|tom yum|tom kha|corbas/i,"🍲"],
 [/curry|\bcari\b|massal|masala|dal|dahl|korma|tikka|massaman|panang|vindaloo|chana|kare/i,"🍛"],[/sushi|onigiri|kimbap|maki/i,"🍙"],[/riz|risotto|paella|bibimbap|nasi|donburi|katsudon|oyakodon|pilaf|koshari|mjadra/i,"🍚"],
 [/p[aâ]tes|spaghetti|lasagn|penne|fettuccine|bucatini|pappardelle|ravioli|gnocchi|gnudi|macaroni|tortellini|cacio|carbonara|bolognese|ragu|ragù|pastitsio/i,"🍝"],
 [/gyoza|wonton|dim sum|siu mai|har gow|jiaozi|xiao long|bao|pao|mochi|dumpling|manti|momo/i,"🥟"],[/nem|rouleau|spring roll|samosa|b[öo]rek|empanada|chausson|cigare/i,"🥠"],
 [/salade|tabou|fattoush|caprese|ceviche|aguachile|poke|bowl/i,"🥗"],[/cr[eê]pe|galette|pancake|blini|jianbing|b[aá]nh x[eè]o|okonomiyaki/i,"🥞"],[/gaufre/i,"🧇"],
 [/cookie|sabl|cantuccini|amaretti|ma.amoul|langue/i,"🍪"],[/cheesecake|g[aâ]teau|cake|b[uû]che|galette des rois|charlotte|pavlova|for[eê]t.noire|fraisier|op[eé]ra|brownie|fondant|tarte|tatin|clafoutis|far |flan|basbousa|tres leches|tiramisu|roul[eé]/i,"🍰"],
 [/mousse|cr[eè]me|panna|pudding|riz au lait|zabaione|sabayon|[iî]le flottante|affogato|sorbet|glace/i,"🍮"],[/chocolat|truffe/i,"🍫"],
 [/croissant|chocolatine|pains? au|brioche|kouign|cinnamon|roul[eé]s à la|panettone|stollen|couronne des rois/i,"🥐"],[/pain|focaccia|ciabatta|naan|pita|bagnat|piadina|arepa|bruschetta|croque|sandwich|b[aá]nh m[iì]|toast|muffin anglais/i,"🥖"],
 [/churros|beignet|loukoumad|zeppole|chouquette|profiterole|[eé]clair|choux|paris-brest|gouger/i,"🍩"],[/macaron/i,"🍬"],[/baklava|knafeh|halawet|galaktobour|bougatsa|portokalopita/i,"🍯"],
 [/houmous|hummus|baba|tzatziki|guacamole|dip|tapenade|tarama|labneh|muhammara|caviar|melitzano|skordalia|tirokafteri|ktipiti|zaalouk|foul|pico|salsa|aïoli|aioli|toum/i,"🥣"],
 [/sauce|huile|vinaigrette|mayonnaise|b[eé]chamel|pesto|harissa|confit d.oignon|beurre|ketchup|teriyaki|hoisin|chili oil|hollandaise|b[eé]arnaise|tartare\)|tao sa|p[aâ]te de haricot|cr[eè]me p[aâ]tissi/i,"🫙"],
 [/frites|patatas|batata|pomme.? de terre|gratin|pur[eé]e|aligot|tartiflette|parmentier|r[oö]sti|tortilla de patatas|korokke/i,"🥔"],
 [/[oœ]uf|omelette|shakshuka|chakchouka|huevos|tamagoyaki|brouillade|frittata|kuku|quiche|souffl/i,"🍳"],
 [/crevette|gambas|scampi|ebi|garides/i,"🍤"],[/poisson|saumon|thon|sole|cabillaud|moules|palourde|vongole|bouillabaisse|fritto misto|pescado|tataki/i,"🐟"],
 [/poulet|chicken|karaage|yakitori|volaille|canard|dinde|cordon bleu|tandoori|tikka|teriyaki|chich|souvlaki|yassa|coq/i,"🍗"],
 [/b[oœ]uf|steak|bulgogi|bourguignon|stroganoff|kefta|keftedes|tartare|carpaccio|chili con|osso|veau|agneau|porc|cochinita|carnitas|gyros|shawarma|saucisse|rougail|choucroute|cassoulet|lard/i,"🥩"],
 [/fromage|fondue|raclette|saganaki|halloumi|queso|mac|cheese/i,"🧀"],[/tofu|tempeh|seitan|edamame/i,"🫘"],[/l[eé]gume|ratatouille|tian|briam|aubergine|courgette|chou|brocoli|[eé]pinard|poireau|imam|caponata|parmigiana/i,"🥦"],
 [/granola|porridge|avoine|energy|barre/i,"🥣"],
];
const CK_FOOD = [ // couleur de la nourriture selon les mots-clés
 [/chocolat|cacao|brownie|mole|op[eé]ra|truffe/i,["#c79a72","#5c3a21"]],[/matcha|pesto|vert|[eé]pinard|palak|spanak|basilic|herbes|taboul|kale|petits pois/i,["#cfe8b4","#4f8a3c"]],
 [/curry|dal|dahl|safran|milanese|korma|massaman|jaune|curcuma|ma[iï]s|polenta/i,["#ffe08a","#e0a020"]],[/tomate|bolognese|rag[uù]|arrabbiata|marinara|rougail|shakshuka|chakchouka|harissa|pizza|chili|piment|rouge|amatriciana|puttanesca|birria|pozole/i,["#ffb4a2","#c8372d"]],
 [/fraise|framboise|fruits rouges|cerise|betterave|grenade/i,["#ffc2cc","#c9184a"]],[/mangue|coco|sago|ananas|passion/i,["#fff0c2","#f2a541"]],[/caramel|cr[eè]me br|tatin|miel|baklava|dor[eé]/i,["#f6d6a0","#b9772e"]],
 [/citron|lemon|limoncello/i,["#fff5b0","#e6c229"]],[/poisson|crevette|saumon|thon|fruits de mer|moules/i,["#ffd9c9","#e07a5f"]],[/fromage|cheese|gratin|alfredo|carbonara|cacio|b[eé]chamel|blanquette|cr[eè]me/i,["#fff3d6","#d9b26a"]],
 [/b[oœ]uf|bourguignon|steak|agneau|braise|daube|cassoulet/i,["#d9a58a","#7a3b28"]],[/poulet|volaille|yassa|coq/i,["#ffe0b2","#c67b3a"]],
];
// Recettes compactes de chefskiss-data2.js et chefskiss-data3.js -> même format que chefskiss-data.js
// (13e champ facultatif : occasions de fête, « noel,reveillon »)
function expandCK([id,n,ty,ca,cu,d,p,c,mr,m,ings,steps,occ]){
  const di={R:"Rapide/Facile",T:"Typique/Traditionnel",F:"Exceptionnel/Fête"}[d];
  const i=ings.split("|").map(s=>s.trim()).filter(Boolean).map(s=>{ const k=s.indexOf("="); return [s.slice(0,k).trim(), s.slice(k+1).trim()]; });
  const r={id,n,ty,ca,cu,di,p,c,mr,m,op:/one.?pot/i.test(mr)?1:0,i,s:steps.split("|").map(s=>s.trim()).filter(Boolean)};
  if(occ) r.occ=occSplit(occ);
  return r;
}
let CKD=null; // recettes décorées (emoji, couleurs, illustration)
// plat enregistré (perso ou modifié) : réparé si possible, sinon ignoré, pour qu'une donnée abîmée ne bloque pas l'app
function ckNormalize(r){
  if(!r || typeof r!=="object" || typeof r.id!=="string" || !r.id || typeof r.n!=="string" || !r.n.trim() || !Array.isArray(r.i)) return null;
  const str = v => typeof v==="string" ? v : "";
  const i=r.i.filter(x=>Array.isArray(x) && typeof x[0]==="string" && x[0].trim()).map(([a,b])=>[a, str(b)||"au goût"]);
  if(!i.length) return null;
  const s=Array.isArray(r.s) ? r.s.filter(x=>typeof x==="string" && x.trim()) : [];
  return {...r, ty:str(r.ty)||"Meal", ca:str(r.ca), cu:CK_CUISINES[r.cu]?r.cu:"Autre", di:str(r.di)||"Rapide/Facile",
    p:+r.p>=0?+r.p:0, c:+r.c>=0?+r.c:0, mr:str(r.mr), m:str(r.m), i, s:s.length?s:["Voir la vidéo ou ajoute les étapes."],
    photo:/^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|photos\/[\w.-]+)$/.test(str(r.photo)) ? r.photo : undefined};
}
function ckData(){
  if(CKD) return CKD;
  const rawEdits=store.get("ckedits",{}), edits={};
  Object.entries(rawEdits).forEach(([id,o])=>{ const n=ckNormalize(o&&{...o,id}); if(n) edits[id]=n; });
  const customs=store.get("ckcustom",[]).map(ckNormalize).filter(Boolean);
  const occ={}; // occasions par id : gardées si la recette est modifiée
  Object.entries(window.CK_FETES||{}).forEach(([id,o])=>occ[id]=occSplit(o));
  const base=(window.CK||[]).concat((window.CK2||[]).map(expandCK), (window.CK3||[]).map(expandCK));
  base.forEach(r=>{ if(r.occ&&r.occ.length) occ[r.id]=[...new Set([...(occ[r.id]||[]),...r.occ])]; });
  CKD = base.map(r=>edits[r.id]?{...edits[r.id],edited:true}:r).concat(customs.map(r=>({...r,custom:true}))).map(r=>{
    const txt=r.n+" "+r.ca;
    const emo=(CK_EMO.find(([re])=>re.test(r.n))||[0,CK_TYPES[r.ty]?.icon||"🍽️"])[1];
    const food=(CK_FOOD.find(([re])=>re.test(r.n))||CK_FOOD.find(([re])=>re.test(r.i.map(x=>x[0]).join(" ")))||[0,null])[1] || (CK_CUISINES[r.cu]||CK_CUISINES.Autre).c;
    const kind = r.ca==="Soupe"||/soupe|velout|ramen|ph[ởo]\b|laksa|bouillon|congee|pozole|miso|tom yum|tom kha|minestrone|gaspacho|gazpacho|bouillabaisse|borscht/i.test(r.n) ? "soupe"
      : r.ty==="Sauce" ? "bocal"
      : (r.ty==="Dessert" && /mousse|cr[eè]me|panna|pudding|riz au lait|sago|sticky|tiramisu|zabaione|sabayon|[iî]le flottante|affogato|sorbet|glace|verrine|chia|perles|mochi|tres leches/i.test(r.n)) ? "coupe"
      : r.ty==="Dessert" ? "dessert"
      : (r.ty==="Snack" && /gyoza|wonton|dim sum|siu mai|har gow|jiaozi|xiao long|bao|pao|mochi|bánh bao|zongzi|dumpling/i.test(r.n)) ? "vapeur"
      : r.ty==="Breakfast" ? "assiette" : (r.ty==="Snack" ? "planche" : "assiette");
    return {...r, ...ckClassify(r), cook:r.c, emoji:emo, c:food, kind, t:r.p+r.c, ingTxt:r.i.map(x=>x[0]).join(" ").toLowerCase(), occ:r.custom?(r.occ||[]):(occ[r.id]||[])};
  });
  return CKD;
}
const ckGet = id => ckData().find(r=>r.id===id);
const isCK = id => !!id && !R.some(r=>r.id===id) && !!ckGet(id);
const ckTime = m => m>=60 ? `${Math.floor(m/60)} h${m%60?" "+String(m%60).padStart(2,"0"):""}` : `${m} min`;
const ckShort = n => n.replace(/\s*\(.*?\)\s*/g," ").replace(/^[^:]{2,20} : /,"").trim();
const ckSub = n => (n.match(/\(([^)]*)\)/)||[])[1]||"";
const ckGrad = r => `linear-gradient(160deg, ${r.c[0]}, ${r.c[1]})`;

/* ---------- Illustration (même style dessiné que le gobelet) ---------- */
function plateSVG(r, enter=true){
  const id="p"+(++uid), rnd=rng(r.id), c0=r.c[0], c1=r.c[1], light=mixHex(c0,"#ffffff",.35), deep=mixHex(c1,INK,.2);
  const cu=(CK_CUISINES[r.cu]||CK_CUISINES.Autre).c;
  let art="", around="";
  const steam=(xs,y)=>xs.map((x,i)=>`<path class="steam" d="M${x} ${y} q-8 -12 0 -24 q8 -12 0 -24" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round" style="--dl:${i*.5}s"/>`).join("");
  const herbs=n=>{ let s=""; for(let i=0;i<n;i++){ const x=70+rnd()*100, y=126+rnd()*26; s+=`<path class="pop" d="M${x.toFixed(1)} ${y.toFixed(1)} q6 -9 13 -3 q-6 8 -13 3z" fill="#5cb85c" stroke="${INK}" stroke-width="1.6" style="--dl:${(1+i*.07).toFixed(2)}s"/>`; } return s; };
  if(r.kind==="soupe"){
    art=`<g class="dish"><path d="M30 150 Q34 238 120 240 Q206 238 210 150 Z" fill="${cu[0]}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M40 190 Q120 206 200 190" stroke="${cu[1]}" stroke-width="7" fill="none" opacity=".75"/>
      <ellipse cx="120" cy="150" rx="90" ry="20" fill="${INK}"/><ellipse cx="120" cy="150" rx="84" ry="16" class="liqpop" fill="${c0}"/>
      <ellipse cx="120" cy="150" rx="84" ry="16" fill="url(#${id}hd)"/>
      ${[0,1,2,3,4].map(i=>`<circle class="pop" cx="${(62+i*28+rnd()*8).toFixed(1)}" cy="${(146+rnd()*8).toFixed(1)}" r="${(4+rnd()*3).toFixed(1)}" fill="${i%2?c1:light}" stroke="${INK}" stroke-width="1.5" style="--dl:${(.9+i*.08).toFixed(2)}s"/>`).join("")}
      ${herbs(4)}<path d="M96 246 h48 l-6 10 h-36z" fill="${cu[0]}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      ${r.cu==="Asiatique"
        ? `<g class="chop"><rect x="150" y="58" width="7" height="100" rx="3" transform="rotate(24 153 108)" fill="#e9c46a" stroke="${INK}" stroke-width="2.5"/><rect x="166" y="62" width="7" height="100" rx="3" transform="rotate(30 169 112)" fill="#e9c46a" stroke="${INK}" stroke-width="2.5"/></g>`
        : `<g class="chop"><path d="M150 146 L186 70" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M150 146 L186 70" stroke="#d9d9d9" stroke-width="5" stroke-linecap="round"/><ellipse cx="190" cy="62" rx="10" ry="14" transform="rotate(25 190 62)" fill="#d9d9d9" stroke="${INK}" stroke-width="3"/></g>`}</g>`;
    around=steam([88,120,152],120);
  } else if(r.kind==="coupe"){
    art=`<g class="dish"><path d="M104 214 L108 244 H132 L136 214Z" fill="#fff" fill-opacity=".5" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <ellipse cx="120" cy="248" rx="42" ry="9" fill="#fff" stroke="${INK}" stroke-width="3.5"/>
      <path d="M44 100 Q48 212 120 216 Q192 212 196 100 Z" fill="#fff" fill-opacity=".35"/>
      <clipPath id="${id}cc"><path d="M44 100 Q48 212 120 216 Q192 212 196 100 Z"/></clipPath>
      <g clip-path="url(#${id}cc)"><g class="slice"><path d="M48 150 Q54 210 120 213 Q186 210 192 150 Z" fill="${c1}"/><path d="M47 128 Q120 140 193 128 L192 150 Q120 162 48 150Z" fill="${light}"/>
      <path d="M45 108 Q120 120 195 108 L193 128 Q120 140 47 128Z" fill="${mixHex(c0,"#fff",.6)}"/>
      <path d="M48 150 Q54 210 120 213 Q186 210 192 150 Z" fill="url(#${id}hd)"/></g></g>
      <path d="M44 100 Q48 212 120 216 Q192 212 196 100 Z" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <ellipse cx="120" cy="100" rx="76" ry="12" fill="${light}" stroke="${INK}" stroke-width="3.5"/>
      <path d="M58 116 L70 196" stroke="#fff" stroke-opacity=".6" stroke-width="6" stroke-linecap="round"/>
      <g class="cream">${[0,1,2,3,4].map(i=>`<circle cx="${(78+i*21).toFixed(0)}" cy="${(96-(i%2)*4).toFixed(0)}" r="${(8+rnd()*4).toFixed(1)}" fill="${i%2?c0:c1}" stroke="${INK}" stroke-width="2"/>`).join("")}
      <path d="M122 78 q-12 -4 -6 -16 q2 -14 16 -10 q12 4 4 18z" fill="#fffaf2" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="124" cy="52" r="8" fill="#d62839" stroke="${INK}" stroke-width="2.6"/><path d="M124 44 q4 -12 14 -14" stroke="${INK}" stroke-width="2.2" fill="none"/>
      <path d="M150 88 L176 40" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M150 88 L176 40" stroke="#e9c46a" stroke-width="3.5" stroke-linecap="round"/></g></g>`;
  } else if(r.kind==="dessert"){
    art=`<g class="dish"><ellipse cx="120" cy="236" rx="96" ry="18" fill="#fff" stroke="${INK}" stroke-width="4"/>
      <g class="slice"><path d="M48 228 L196 228 L196 150 L48 112 Z" fill="${light}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M48 172 L196 196" stroke="${c1}" stroke-width="10"/><path d="M48 140 L196 172" stroke="${mixHex(c0,"#fff",.6)}" stroke-width="7"/>
      <path d="M196 150 L196 228" stroke="${INK}" stroke-width="4"/><path d="M48 112 L196 150 L196 228" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M44 112 Q60 96 80 108 Q98 98 116 114 Q136 106 152 124 Q172 118 198 150 L48 116Z" fill="${c1}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/></g>
      <g class="cream"><path d="M104 104 q-14 -2 -10 -14 q-2 -14 14 -14 q4 -14 16 -6 q14 0 8 16 q8 12 -8 16z" fill="#fffaf2" stroke="${INK}" stroke-width="3"/>
      <circle cx="118" cy="66" r="8" fill="#d62839" stroke="${INK}" stroke-width="2.6"/><path d="M118 58 q4 -12 14 -14" stroke="${INK}" stroke-width="2.2" fill="none"/></g></g>`;
  } else if(r.kind==="bocal"){
    art=`<g class="dish"><rect x="66" y="96" width="108" height="138" rx="22" fill="${c0}" stroke="${INK}" stroke-width="4"/>
      <rect x="66" y="96" width="108" height="138" rx="22" fill="url(#${id}hd)"/>
      <rect x="84" y="138" width="72" height="44" rx="8" fill="#fffaf0" stroke="${INK}" stroke-width="3"/><text x="120" y="167" text-anchor="middle" font-size="24">${r.emoji}</text>
      <path d="M80 112 L86 214" stroke="#fff" stroke-opacity=".6" stroke-width="7" stroke-linecap="round"/>
      <g class="lid"><rect x="70" y="72" width="100" height="28" rx="7" fill="${cu[1]}" stroke="${INK}" stroke-width="4"/><path d="M78 86 H162" stroke="${INK}" stroke-opacity=".4" stroke-width="2"/></g>
      <path d="M150 232 q6 14 -4 22" stroke="${c1}" stroke-width="7" fill="none" stroke-linecap="round"/></g>`;
  } else if(r.kind==="vapeur"){
    art=`<g class="dish"><path d="M34 160 H206 V222 Q206 236 192 236 H48 Q34 236 34 222Z" fill="#e3b778" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      ${[52,82,112,142,172].map(x=>`<path d="M${x} 166 V230" stroke="${INK}" stroke-opacity=".35" stroke-width="2"/>`).join("")}
      ${[0,1,2].map(i=>`<g class="pop" style="--dl:${(1+i*.12).toFixed(2)}s"><path d="M${62+i*44} 160 Q${62+i*44} 120 ${84+i*44} 116 Q${106+i*44} 120 ${106+i*44} 160Z" fill="${light}" stroke="${INK}" stroke-width="3"/><path d="M${76+i*44} 124 q8 8 16 0" stroke="${INK}" stroke-width="2" fill="none"/></g>`).join("")}
      <g class="lid"><path d="M28 110 Q120 40 212 110 Z" fill="#d9a85c" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="104" y="58" width="32" height="14" rx="6" fill="#b5803b" stroke="${INK}" stroke-width="3"/></g></g>`;
    around=steam([84,120,156],70);
  } else if(r.kind==="planche"){
    art=`<g class="dish"><rect x="26" y="186" width="188" height="44" rx="14" fill="#c98b4f" stroke="${INK}" stroke-width="4"/><circle cx="198" cy="208" r="7" fill="#fff8f1" stroke="${INK}" stroke-width="3"/>
      ${[0,1,2,3].map(i=>`<g class="pop" style="--dl:${(.8+i*.12).toFixed(2)}s"><ellipse cx="${62+i*38}" cy="${176-(i%2)*10}" rx="22" ry="17" fill="${i%2?c0:light}" stroke="${INK}" stroke-width="3"/><path d="M${52+i*38} ${172-(i%2)*10} q10 -8 20 0" stroke="${c1}" stroke-width="3" fill="none"/></g>`).join("")}
      <g class="cream"><path d="M150 150 q2 -26 26 -28 q24 2 26 28z" fill="${c1}" stroke="${INK}" stroke-width="3"/><ellipse cx="176" cy="150" rx="28" ry="8" fill="#fff" stroke="${INK}" stroke-width="3"/></g></g>`;
  } else { // assiette
    let food=`<path class="mound" d="M62 170 Q66 118 102 112 Q120 92 142 110 Q178 116 180 170 Z" fill="${c0}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <path class="mound" d="M62 170 Q66 118 102 112 Q120 92 142 110 Q178 116 180 170 Z" fill="url(#${id}hd)"/>`;
    for(let i=0;i<6;i++){ const x=78+rnd()*82, y=122+rnd()*36; food+=`<ellipse class="pop" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(7+rnd()*5).toFixed(1)}" ry="${(5+rnd()*3).toFixed(1)}" fill="${i%2?c1:deep}" stroke="${INK}" stroke-width="1.8" style="--dl:${(.9+i*.07).toFixed(2)}s"/>`; }
    art=`<g class="dish"><ellipse cx="120" cy="182" rx="104" ry="44" fill="${cu[0]}" stroke="${INK}" stroke-width="4"/>
      <ellipse cx="120" cy="178" rx="78" ry="30" fill="#fffdf8" stroke="${INK}" stroke-width="2.5" stroke-opacity=".5"/>
      <path d="M30 186 Q120 236 210 186" stroke="${cu[1]}" stroke-width="5" fill="none" opacity=".7"/>
      <g class="food">${food}${herbs(5)}</g>
      <g class="chop"><path d="M222 120 v90" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M222 120 v90" stroke="#d9d9d9" stroke-width="4" stroke-linecap="round"/>
      <path d="M14 120 v90" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M14 120 v90" stroke="#d9d9d9" stroke-width="4" stroke-linecap="round"/><path d="M8 118 v24 M14 118 v24 M20 118 v24" stroke="${INK}" stroke-width="2.5"/></g></g>`;
    if(r.cook>=15 && rnd()<.8) around=steam([96,124,152],108);
  }
  const sparks=[[26,64,1],[214,72,.85],[30,250,.7],[212,250,.75]].map(([x,y,s],i)=>
    `<path class="spark" d="${STAR}" transform="translate(${x} ${y}) scale(${s})" fill="#f6d365" stroke="${INK}" stroke-width="2" style="--dl:${i*.5}s"/>`).join("");
  let ground=""; for(let i=0;i<6;i++){ const x=40+rnd()*160, y=262+rnd()*10, rx=3+rnd()*6; ground+=`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${(rx*.45).toFixed(1)}" fill="${i%2?c1:cu[1]}" opacity=".8"/>`; }
  return `<svg viewBox="0 0 240 280" role="img" aria-label="${esc(r.n)}" class="platesvg k-${r.kind}${enter?" enter":""}">
    <defs><pattern id="${id}hd" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".95" fill="${INK}" opacity=".2"/></pattern></defs>
    <ellipse cx="120" cy="262" rx="90" ry="8" fill="${INK}" opacity=".07"/>${ground}
    ${art}${around}${sparks}</svg>`;
}

/* ---------- Accueil ---------- */
function ckPickRandom(){
  let D=ckData();
  if(fetesOn()){ const p=D.filter(r=>r.occ.length); if(p.length>5) D=p; } // saison des fêtes : pastille de l'accueil
  let r;
  do { r=D[Math.floor(Math.random()*D.length)]; } while(D.length>1 && r.id===state.ckRandom);
  state.ckRandom=r.id;
  const others=D.filter(x=>x.id!==r.id).sort(()=>Math.random()-.5);
  const near=others.filter(x=>x.grp===r.grp && x.sub===r.sub);
  state.ckPicks=[...new Set([...near.slice(0,4),...others.filter(x=>x.grp===r.grp),...others])].slice(0,6).map(x=>x.id);
}

/* ---------- Photos (Wikipédia / Wikimedia Commons, licences libres) ---------- */
// chefskiss-photos.js : window.CKP = {id: {i: vignette, f: fichier, a: auteur, l: licence, p: page source}}
// tailles standard servies par Wikimedia : 120, 250, 330, 500, 960…
// photos hébergées avec l'app (photos/), sinon vignette Wikimedia
// petites vignettes (≤ 160 px) : photos/s/, 160 px de côté
// copie intégrée à l'APK (file://) : les photos ne sont pas embarquées, on les prend en ligne
const PHOTO_BASE = location.protocol==="file:" ? "https://exciid.github.io/shakies/" : "";
const ckPhoto = (r, w=500) => { if(r.photo) return r.photo; if(r.nophoto) return null; const p=(window.CKP||{})[r.id]; return !p ? null : p.s ? PHOTO_BASE+(w<=160 ? p.s.replace(/^photos\//,"photos/s/").replace(/\.\w+$/,".jpg") : p.s) : p.i.split("?")[0].replace(/\/\d+px-/, `/${w}px-`); };
const ckImg = (r, w) => { const u=ckPhoto(r,w); return u ? `<img class="ph" src="${u}" loading="lazy" alt="">` : ""; };
function ckCredit(r){
  if(r.photo) return "📷 Ta photo";
  const p=!r.nophoto && (window.CKP||{})[r.id]; if(!p) return "";
  const file="https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(p.f);
  return `📷 ${p.g?"Photo d’illustration (plat proche) · ":""}${p.a?esc(p.a)+" · ":""}${p.l?esc(p.l)+" · ":""}<a href="${file}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
}
