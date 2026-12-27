## [0.2.5](https://github.com/Wadiou/intlstack/compare/v0.2.4...v0.2.5) (2026-12-27)

### Features

* **core:** keep the time zone of the reader in the state ([db83b8c](https://github.com/Wadiou/intlstack/commit/db83b8c1771551bd37e98b8ce29bba67bbfa4402))
* **react:** read and change the time zone with useTimeZone ([ad289af](https://github.com/Wadiou/intlstack/commit/ad289afc6fc7af832cff7addd052dcb9e71396c8))

## [0.2.4](https://github.com/Wadiou/intlstack/compare/v0.2.3...v0.2.4) (2026-12-27)

### Features

* **examples:** demonstrate React Router server rendering and hydration ([e08129d](https://github.com/Wadiou/intlstack/commit/e08129ded9aa20453769eda19ee37fbe8be9b761))
* **examples:** run React Router as an SPA or a prerendered site ([c033102](https://github.com/Wadiou/intlstack/commit/c03310240d3e53880b885f4d2f43859be7d3ae57))
* **react-router:** hydrate the provider from root loader data ([ea4b241](https://github.com/Wadiou/intlstack/commit/ea4b241359a419c0928365f3b987a30ae67b1713))
* **react-router:** include the adapter in npm releases ([e69afc1](https://github.com/Wadiou/intlstack/commit/e69afc1087ee1a680386944eb67b4a09f04001bb))
* **react-router:** localize links and programmatic navigation ([2b11291](https://github.com/Wadiou/intlstack/commit/2b112913193b5f0b9ff11bc7dc347dd1222a68b0))
* **react-router:** share request translations across loaders and actions ([885d545](https://github.com/Wadiou/intlstack/commit/885d545fa97d4abd8870671302911207e0787138))

### Bug Fixes

* **react-router:** resolve locales and redirects under a basename ([3903cb5](https://github.com/Wadiou/intlstack/commit/3903cb5b0baa9c9939e5765d72bb5a367c94c509))

## [0.2.3](https://github.com/Wadiou/intlstack/compare/v0.2.2...v0.2.3) (2026-12-26)

### Features

* **core:** give the messages of a locale with forLocale ([c98d0f7](https://github.com/Wadiou/intlstack/commit/c98d0f722a60bd8d20c39c79de20b89b30f5e238))
* **next:** include the React package ([19a7fa9](https://github.com/Wadiou/intlstack/commit/19a7fa9d492c7b0b530e03c24ef669e171aec0f1))
* **next:** keep the locale in links, and open the same page with setLocale ([87be7c8](https://github.com/Wadiou/intlstack/commit/87be7c88adb292aa381cc769b3d8e4e04d84d617))
* **next:** publish the package ([50b65b5](https://github.com/Wadiou/intlstack/commit/50b65b58c818c8a4d4808786c5f6dda8faf8e5de))
* **next:** send each reader to the page of their locale in proxy.ts ([58f2615](https://github.com/Wadiou/intlstack/commit/58f261527e363f722641a0e78c50b5429d8b4927))
* **routing:** say whether a path is ignored ([cdb662c](https://github.com/Wadiou/intlstack/commit/cdb662c158e76bce85f73c9bc9568c6b79d80403))

### Bug Fixes

* **next:** leave ignored paths out of the locale folder ([2f385bf](https://github.com/Wadiou/intlstack/commit/2f385bfa192df9a4311341a8196fe4749688d91c))

## [0.2.2](https://github.com/Wadiou/intlstack/compare/v0.2.1...v0.2.2) (2026-12-26)

### Features

* **core:** give the tools of a locale with forLocale ([8ef6990](https://github.com/Wadiou/intlstack/commit/8ef69900e254e5b6337c88dd719bee9324c4489b))
* **core:** name the tools of a locale with LocaleTools ([d7175e4](https://github.com/Wadiou/intlstack/commit/d7175e423ea68f31f5ee08aaf5fb64c61049c3f9))
* **core:** provide fixed translations and formatting from a catalog ([7ce7eb1](https://github.com/Wadiou/intlstack/commit/7ce7eb1fb42647a33bf335a9dfa619057587eb50))
* **core:** share catalog downloads across independent i18n instances ([feb299b](https://github.com/Wadiou/intlstack/commit/feb299b490a63bfa0410b212ce45e6f0566240d1))
* **core:** share lazy message downloads with createCatalog ([c512711](https://github.com/Wadiou/intlstack/commit/c51271171254d38279f8eef33cd3b33e86338a4f))

## [0.2.1](https://github.com/Wadiou/intlstack/compare/v0.2.0...v0.2.1) (2026-12-26)

### Features

* **tanstack:** publish the package ([8ed3427](https://github.com/Wadiou/intlstack/commit/8ed34276d050385276210c2c82b7681bf9ca1773))

## [0.2.0](https://github.com/Wadiou/intlstack/compare/v0.1.2...v0.2.0) (2026-12-26)

### ⚠ BREAKING CHANGES

* **core:** export attempt from intlstack/utils only

### Features

* **core:** say what is wrong in every error ([361bdbf](https://github.com/Wadiou/intlstack/commit/361bdbfc1bab96dcfaf440a3d427fa958b1a6b26))
* **routing:** resolve the URL that a reader opens in a browser ([1b50cce](https://github.com/Wadiou/intlstack/commit/1b50cce160dcc3fdf485051d110e714c110c8e23))
* **tanstack:** add the provider around the app ([03c01f3](https://github.com/Wadiou/intlstack/commit/03c01f3d0080c2e853890f67cf808e0171e47ae5))
* **tanstack:** change the URL with the locale, and save it ([d9c9fb3](https://github.com/Wadiou/intlstack/commit/d9c9fb3ebd55baf47d2c8992fe97bcddbf3d1a7e))
* **tanstack:** follow the saved locale on a page built in advance ([d3b1651](https://github.com/Wadiou/intlstack/commit/d3b16515743e640d8fc7e8cbe21eb2d26920cde9))
* **tanstack:** keep the locale in the URL after the back button ([0c94dd5](https://github.com/Wadiou/intlstack/commit/0c94dd5a62724f80aeb9f5580d2b337e6d149ab9))
* **tanstack:** put the language in every link ([5747275](https://github.com/Wadiou/intlstack/commit/57472759c0b48be7bf6c9ae949f2e065189dff99))
* **tanstack:** redirect to the locale of the reader on a Start server ([0da7df6](https://github.com/Wadiou/intlstack/commit/0da7df6eea68a95848ec542bcd4e63af7e70a1bc))
* **tanstack:** render in the locale of the reader on a Start server ([7d76f38](https://github.com/Wadiou/intlstack/commit/7d76f384ac08111e2defc03ddd402ef1342c90ed))
* **tanstack:** save the language of the first URL ([27b7db7](https://github.com/Wadiou/intlstack/commit/27b7db7d9a03985071802aa7e1843ba2f6f0ea24))
* **tanstack:** start in the language of the reader ([0d79341](https://github.com/Wadiou/intlstack/commit/0d79341f0068169cba5a246ab42b3176af5c3a58))

### Bug Fixes

* **core:** try a download again when its source throws at once ([f8b9437](https://github.com/Wadiou/intlstack/commit/f8b9437be5d43da5973dfe0ee9b1a848b3b13a2f))
* **tanstack:** keep the locale in the URL when it cannot be saved ([7d39a79](https://github.com/Wadiou/intlstack/commit/7d39a795c5472cd96f08f229ecd917da6afdbb9f))
* **tanstack:** support an app in a folder on a Start server ([2816fa3](https://github.com/Wadiou/intlstack/commit/2816fa3a31121b5cf0137b04411fd15997e7a87f))

### Code Refactoring

* **core:** export attempt from intlstack/utils only ([6b26896](https://github.com/Wadiou/intlstack/commit/6b26896bb5bcaf2fad2f0b8c3098df02699f53b0))

## [0.1.2](https://github.com/Wadiou/intlstack/compare/v0.1.1...v0.1.2) (2026-12-25)

### Features

* **react:** publish the package, with the same version of the core ([9436450](https://github.com/Wadiou/intlstack/commit/94364509023b11883a15c26cfedafe177fe7d78d))
* **routing:** publish the package ([3e8c477](https://github.com/Wadiou/intlstack/commit/3e8c47714590dc49dd3dbd16a549a0f2d30e0b36))

## [0.1.1](https://github.com/Wadiou/intlstack/compare/v0.1.0...v0.1.1) (2026-12-25)

### Features

* **core:** add an error for a language that is saved nowhere ([04a37d7](https://github.com/Wadiou/intlstack/commit/04a37d72beaa3479c48db9be0b8674bda0e740f9))
* **core:** add errors for the places that keep a language ([577ee74](https://github.com/Wadiou/intlstack/commit/577ee748eaa12d8ea1739089c8623518f780f548))
* **core:** add errors for the prefix of a language ([9b0e60f](https://github.com/Wadiou/intlstack/commit/9b0e60f8198086505db2dff6a9120d5d6f23b8e6))
* **core:** download the messages of a language once ([924d4d7](https://github.com/Wadiou/intlstack/commit/924d4d79b5983fc941bf61ae77850e094e604e92))
* **core:** export the state as intlstack/state ([009ef99](https://github.com/Wadiou/intlstack/commit/009ef99919125b12d8daeb83a014b72097c30ebf))
* **core:** hold the language of an app and change it ([9202cda](https://github.com/Wadiou/intlstack/commit/9202cdac79fd07d7d1f0bf9b9b9e45ba2829fab2))
* **core:** let an app register its state, for typed hooks ([faee5b8](https://github.com/Wadiou/intlstack/commit/faee5b86696f857bd9e0228bd33318a8954e7886))
* **core:** try something that can fail, and report it ([4ea8686](https://github.com/Wadiou/intlstack/commit/4ea868696b894c220dfa08a2939d280c0e1498cd))
* **messages:** look in a group with an existing translate function ([3f92839](https://github.com/Wadiou/intlstack/commit/3f92839fb8d43191b67b8552b55f9d5078d1914f))
* **react:** add useFormatter ([40bbcb3](https://github.com/Wadiou/intlstack/commit/40bbcb317fddad8b3589a408d86c82f38bb6407a))
* **react:** add useLocale ([acce561](https://github.com/Wadiou/intlstack/commit/acce561d3b417c70b0ac39aa82f933669615e253))
* **react:** add useTranslations ([a6291cf](https://github.com/Wadiou/intlstack/commit/a6291cff7e7d8ccea4e8cdac728cdf02eacd4120))
* **react:** export the provider and the hooks ([ad94073](https://github.com/Wadiou/intlstack/commit/ad94073de811420407b3fbcba21bfde369c22f5b))
* **react:** give the state of an app to its components ([2871173](https://github.com/Wadiou/intlstack/commit/28711733ccc02baa401542e39f26a64fcab2140c))
* **routing:** change the language in the browser ([962df6b](https://github.com/Wadiou/intlstack/commit/962df6ba3a47e7e3adf6b2a7de99569238e47bd4))
* **routing:** check the prefix of each language ([c78ba61](https://github.com/Wadiou/intlstack/commit/c78ba61698648871f82373b448598c156a5a5231))
* **routing:** find the language a reader prefers ([a3d96b3](https://github.com/Wadiou/intlstack/commit/a3d96b3497691c62158acd8901ffe6b63a8fd9bf))
* **routing:** find the language of a page in the browser ([136cecf](https://github.com/Wadiou/intlstack/commit/136cecf73d691a79891b4c49d4c0de2993af05f0))
* **routing:** find the language of a request ([b32fe83](https://github.com/Wadiou/intlstack/commit/b32fe83c0c73fb04721d853abf0ea43faf7512e8))
* **routing:** find the language of the app that is closest to a reader's ([fe21971](https://github.com/Wadiou/intlstack/commit/fe21971af61ef901b184811422c0c32c551a832e))
* **routing:** guess a language on the server and in the browser ([40b1a64](https://github.com/Wadiou/intlstack/commit/40b1a64f8f81f4820969912020c495c9c45a9111))
* **routing:** guess the language from the browser ([ebe91ae](https://github.com/Wadiou/intlstack/commit/ebe91ae7bd9d5d9c471dfcc4db35bfc99b849093))
* **routing:** ignore paths that never have a language ([6008ce1](https://github.com/Wadiou/intlstack/commit/6008ce1efeba039c476b36e5aa62adbee272f87d))
* **routing:** keep a language on the server and in the browser ([48ef7a9](https://github.com/Wadiou/intlstack/commit/48ef7a942aa2cc3753438e74c76a9b7d00bc9c13))
* **routing:** put a language in a URL, and take it out ([66d523f](https://github.com/Wadiou/intlstack/commit/66d523f982d4e3c6c03229b6f47b907a78af8b31))
* **routing:** read the language a reader chose from a cookie ([e6ec391](https://github.com/Wadiou/intlstack/commit/e6ec391e3c51adfb660e083f960467230961fb8f))
* **routing:** refuse settings that lose the language ([88cb820](https://github.com/Wadiou/intlstack/commit/88cb820b45101d414361abbb006ecbca03fa3087))
* **routing:** save a language in every place of the app ([6af371c](https://github.com/Wadiou/intlstack/commit/6af371c466ab6834f6b12f26d6fc56730676e907))
* **routing:** save a language in the storage of the browser ([66eda41](https://github.com/Wadiou/intlstack/commit/66eda412726d1e90c3aab816c1afa8e2154d1663))
* **routing:** save a language on the server and in the browser ([0e2a7cc](https://github.com/Wadiou/intlstack/commit/0e2a7cc921558f46d2c433c2e3d4afe3c8dfcfdf))
* **routing:** save the language of the URL ([383318f](https://github.com/Wadiou/intlstack/commit/383318ff62c5e1b76095a6ebbf82a37560e59c35))
* **routing:** send a reader to the URL of their language ([162cb37](https://github.com/Wadiou/intlstack/commit/162cb3774553f17bf1245caecfae1c443e0feea9))
* **routing:** show the page when a place of the app fails ([442ce87](https://github.com/Wadiou/intlstack/commit/442ce87699322f8d7a3a304da4602182859eb55a))
* **routing:** split a path from its query, and keep it on the site ([26cf99d](https://github.com/Wadiou/intlstack/commit/26cf99da7097f4d867f682e3611d01f60f270643))
* **routing:** suggest a language on the first visit instead of a redirect ([dcf16f6](https://github.com/Wadiou/intlstack/commit/dcf16f6e7f31a45f3b6e737bc3764419a62d6673))
* **routing:** tell when a reader opens a page ([1e1a498](https://github.com/Wadiou/intlstack/commit/1e1a49802b03629d8afacb2154851e23ea8d0c4b))
* **routing:** use other settings for some paths ([9b4b7a6](https://github.com/Wadiou/intlstack/commit/9b4b7a6d1a74f37a3fdd580e5b948cc4e43c4f4a))

### Bug Fixes

* **routing:** read a full URL in every function ([434f858](https://github.com/Wadiou/intlstack/commit/434f858eaa36189d7ec1e5ea24b89337be669fc3))
* **routing:** save nothing for a page that is loaded in advance ([236c9ad](https://github.com/Wadiou/intlstack/commit/236c9ad4c9586a718a088aeaa7dab2a11d56b575))

## [0.1.0](https://github.com/Wadiou/intlstack/compare/v0.0.0...v0.1.0) (2026-12-25)

### Features

* **core:** add defineConfig ([22530c7](https://github.com/Wadiou/intlstack/commit/22530c73ec2d3e5e24bba03a22f19b9dc0953b6a))
* **core:** add IntlstackError ([debbfca](https://github.com/Wadiou/intlstack/commit/debbfcaba80405a1dc9fff76cbfc66518bf4c1a5))
* **core:** choose the time zone of the reader ([a2e2497](https://github.com/Wadiou/intlstack/commit/a2e2497cbb0a4f2a87cac895d7c917ebd2156fa8))
* **core:** export the new types and isTimeZone ([1c4bba5](https://github.com/Wadiou/intlstack/commit/1c4bba54eb6c4211f78acf158181ef1ac997a00b))
* **core:** export the public API ([5890c4d](https://github.com/Wadiou/intlstack/commit/5890c4d3b97af2ed6cc7d986e3d7fa073b908be7))
* **core:** generate the names Intl knows ([d3c266c](https://github.com/Wadiou/intlstack/commit/d3c266c77783c115104c3763c70e34d6a9419d82))
* **core:** keep what is built for each locale of a config ([cbb47bb](https://github.com/Wadiou/intlstack/commit/cbb47bbb9fb2d7902be169d20ec1f549b2229ec4))
* **core:** refuse a wrong time zone in the config ([b5caf06](https://github.com/Wadiou/intlstack/commit/b5caf0671942a24f7471452dcfb52c99e059ba4e))
* **core:** remember the style names of the config ([5f9cf5b](https://github.com/Wadiou/intlstack/commit/5f9cf5b57900f462fcc38a1a1c79fb360ad64daa))
* **core:** take a time zone and date ranges in translators and formatters ([add3383](https://github.com/Wadiou/intlstack/commit/add3383d27161d89e13314ccb037b711f83b1764))
* **core:** type the names in the config ([79c87e2](https://github.com/Wadiou/intlstack/commit/79c87e26572d97f9e9424d86c663966093cd51c5))
* **core:** type the options of Intl ([73563a8](https://github.com/Wadiou/intlstack/commit/73563a8d3ec0e8bba9c97d021bdc86a5e085f588))
* **formats:** add createFormatter ([2bd2b89](https://github.com/Wadiou/intlstack/commit/2bd2b891cd9b70d34d1ecaeca29ed9054c8d6503))
* **formats:** add date and time formats ([e98197a](https://github.com/Wadiou/intlstack/commit/e98197a62b811a786296f910425ad1e4a1db6156))
* **formats:** add list and relative time styles to the config ([4953c68](https://github.com/Wadiou/intlstack/commit/4953c687fd388d70caff1f7266a878c77f9aedbc))
* **formats:** add lists and relative time to createFormatter ([57a05ce](https://github.com/Wadiou/intlstack/commit/57a05ce2ae3e9e05f6bfe8f615a748090318bcb2))
* **formats:** add number formats ([e3de6dd](https://github.com/Wadiou/intlstack/commit/e3de6dd0e1ddf9566b3577f7b8995e801fe00937))
* **formats:** check the name of a time zone ([7649ab1](https://github.com/Wadiou/intlstack/commit/7649ab15d053859557847d9e58c93c2b2f6ae182))
* **formats:** choose a format by its style name ([3827bef](https://github.com/Wadiou/intlstack/commit/3827bef4802a71b22085f3e17c8292735fe26eca))
* **formats:** choose plural cases ([03a8a6b](https://github.com/Wadiou/intlstack/commit/03a8a6b3e4b701221b707a9405074b357f3b7291))
* **formats:** choose what to show when a format fails ([031e8cc](https://github.com/Wadiou/intlstack/commit/031e8cc2da724382e87b4139669db24565c62d57))
* **formats:** refuse wrong names in styles ([94f8962](https://github.com/Wadiou/intlstack/commit/94f8962b69d6f55b4d91d1c397b9c88f979e4b95))
* **formats:** show the plain value when a format fails ([4bc5b4a](https://github.com/Wadiou/intlstack/commit/4bc5b4add2b35270da269b9627b15d4f79060916))
* **formats:** tell whether a text is a time zone ([6aa9f0e](https://github.com/Wadiou/intlstack/commit/6aa9f0e0e529c1242b6a022a48f7d22a2a6a6527))
* **formats:** write lists ([bbed3c2](https://github.com/Wadiou/intlstack/commit/bbed3c2f2f4461d5b77ba2e26a7c8f2cc60e1424))
* **formats:** write ranges of dates ([10aa811](https://github.com/Wadiou/intlstack/commit/10aa811bdc80baba1c1f502dfd33f36f56168f5a))
* **formats:** write relative times ([7fef32d](https://github.com/Wadiou/intlstack/commit/7fef32db50e4f525fb0e2bd9d5275aee2c87d7fd))
* **locales:** add locale checks, matching and fallbacks ([8c098e8](https://github.com/Wadiou/intlstack/commit/8c098e8c671064f5d2ac94f00e49ea35130a28e3))
* **locales:** refuse what does not look like a locale ([cda2787](https://github.com/Wadiou/intlstack/commit/cda2787d2cd41f3bdd93f0aaca07ace49661d0eb))
* **locales:** tell the text direction of a locale ([cdb4b62](https://github.com/Wadiou/intlstack/commit/cdb4b628abf2e9fd2d92ef7cbad9affd91ec134b))
* **messages:** add createTranslator ([d76ef2f](https://github.com/Wadiou/intlstack/commit/d76ef2fa55683f846ce0a5fc4790deccb458c639))
* **messages:** add rich, has and namespace to translate ([023e0d8](https://github.com/Wadiou/intlstack/commit/023e0d83c467b27ba86065908b4a28e9d6c3a96d))
* **messages:** check the values of a message ([628d90b](https://github.com/Wadiou/intlstack/commit/628d90bf42e6a78f149894fc7fecb10dd71614e3))
* **messages:** choose a plural or select case ([f5880ea](https://github.com/Wadiou/intlstack/commit/f5880ea7f7241664f1155069440c13aeeee36b27))
* **messages:** connect the new features to createTranslator ([0903458](https://github.com/Wadiou/intlstack/commit/09034581e3aa6e8e376544875cbe20feff46c58f))
* **messages:** find the text of a key ([c0b75cc](https://github.com/Wadiou/intlstack/commit/c0b75cc718fe53879ec016d666d5a757a7001875))
* **messages:** follow the apostrophe rules of ICU ([b54845a](https://github.com/Wadiou/intlstack/commit/b54845a39c7d583727ed0b96254a63267d69e2f9))
* **messages:** let the app make something of each tag ([c3ab5c8](https://github.com/Wadiou/intlstack/commit/c3ab5c8d44bd131e92c73b91eb568bfe9ef98454))
* **messages:** parse ICU messages ([c06d40b](https://github.com/Wadiou/intlstack/commit/c06d40bf80d62136aab239b8495322108f960de2))
* **messages:** read a message character by character ([d324023](https://github.com/Wadiou/intlstack/commit/d324023b77a2d541e6d5c452102e5c0b9b672cc0))
* **messages:** read plural and select cases ([6607081](https://github.com/Wadiou/intlstack/commit/66070812587eca2473571f7323260ad94ec708ea))
* **messages:** read tags in a message ([a7387a8](https://github.com/Wadiou/intlstack/commit/a7387a8f65177de60d83c5d0b6661e68a3d28ac0))
* **messages:** translate a key with fallbacks ([6931459](https://github.com/Wadiou/intlstack/commit/69314593dcf14762cd224a40cc356286d2531873))
* **messages:** type the groups of a catalog ([e4cd970](https://github.com/Wadiou/intlstack/commit/e4cd97080ffc02f10d52bca52b561976c21b7643))
* **messages:** type the messages of the other languages ([732d814](https://github.com/Wadiou/intlstack/commit/732d814104c055365337b6522eb90c7bb58fb7fa))
* **messages:** write a parsed message as text ([5cab76d](https://github.com/Wadiou/intlstack/commit/5cab76d3cdb8e0384e8d5aba2270da8dbd2ce688))

### Bug Fixes

* **core:** report problems where there is no console ([4772ab4](https://github.com/Wadiou/intlstack/commit/4772ab4792a91ea8d616bc680a64cca94aacd4ed))
* **formats:** choose the other case where there is no Intl ([ab95c8d](https://github.com/Wadiou/intlstack/commit/ab95c8d29e5e3292889b34a7fa74e02204cc1004))
* **messages:** refuse messages of a locale the app does not have ([ed96926](https://github.com/Wadiou/intlstack/commit/ed96926eb28b8e32cb42b016f28029bac0b7d623))

### Performance Improvements

* **messages:** let bundlers drop what is kept per locale ([b05df1f](https://github.com/Wadiou/intlstack/commit/b05df1faaaf01abfd7415b41fea00efc3e19f0c5))
