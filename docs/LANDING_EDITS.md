# Правки иллюстрации и движения

05.12.2026. Встроенный imagegen использован для создания чистой фоновой версии assets/landing-background-clean.png. Исторические растры сохранены отдельно. Чистый фон убирает только неподвижный дым и верхние служебные надписи; анимированный слой клубка продолжает использовать прежнюю картинку с дымом. Так движущийся дым сохранён.

Финальный промпт: «Precise local cleanup of this exact1536x1024 image. Remove ONLY the entire small top-left navigation mark (the turquoise droplet/rings logo and the words Разбери свои страхи) and the small top-right words О методике. Replace those two small top areas with matching clean pale blue sky and soft clouds. Everything else must remain exactly aligned and visually unchanged: the main headline, subtitle, central button, black tangled ball with the word СТРАХ, every thin strand, glass ring, turquoise luminous wave, sun, bottom quotations and all other details. No smoke is to be added to this background plate. Keep original framing, colors and1536x1024 dimensions. Do not redesign.»

Предыдущий локальный шаг убрал из фона неподвижный дым слева/сверху клубка и старые плашки До/После. Рабочие подписи сделаны HTML. SVG:43вертикальные полосы заменены одним непрерывно деформируемым изображением, области траектории у кольца перекрываются. Иллюстрация вписана с верхним/нижним отступом, без обрезания солнца и прижатого к краю кольца.

## 06.12.2026 · Новые фоны
Встроенный imagegen: новый воздушный бирюзовый фон с кристаллическими звёздами и шёлковыми лентами по краям, спокойный центр, без текста. Assets/positive-stars-background.png. Шесть отдельных референсов счастья (outputs/happiness); выбран №4, спокойное бирюзовое море с солнцем, облаками и блестящими отражениями, детализированная иллюстрация без текста: assets/parking-ocean.png. Генерация с нуля, не фрагменты первого экрана.

## 06.12.2026 · Цельная правая часть
Built-in imagegen edit landing-background-clean.png: сохранены клубок, кольцо и потоки; удалены растровые надписи, дорисована правая часть с естественным окончанием лент и воздухом до края. Итог assets/landing-complete-right.png. Основной растровый слой без маски удаления старого текста; анимированный дым остаётся отдельным слоем, пульсация уменьшена с20%до1,8%.

## 06.12.2026 · Полная мобильная композиция
По просьбе владельца мобильная главная перерисована одной вертикальной иллюстрацией imagegen: единое небо сверху вниз, пустая верхняя часть для HTML, клубок/кольцо/ленты/солнце внизу; без вставок, масок и швов. assets/landing-mobile-complete.png. На телефоне старый SVG скрыт, фон занимает всю область, лёгкие CSS искры с паузой и reduced-motion.

Горизонтальный телефон использует отдельный цельный фон assets/landing-mobile-landscape.png. ImageGen: светлое небо слева для текста, справа клубок, кольцо, бирюзовый поток и солнце. Сохранены место для верхних кнопок и отдельный ряд подписей внизу.
