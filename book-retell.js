const BookRetell = (() => {
    // 平板内置浏览器往往内核较旧，这里只使用 Chrome 80 级别可用的 API。
    function replaceChildren(node, children) {
        node.textContent = '';
        node.append(...children);
    }

    const pilots = {
        '116_小妖怪上幼儿园': {
            files: ['03.jpg', '07.jpg', '11.jpg'],
            preschool: ['指给我看，哪一张有小妖怪？它在做什么？', '先发生了什么？再选一张图，说说后来发生的事。'],
            primary: ['小妖怪去幼儿园后经历了哪些事？用“先、后来、最后”连起来讲。', '哪件事让你印象最深？从图里找一处线索，说说你为什么这样想。'],
        },
        '117_小猫汤米成长启蒙绘本 上台演出': {
            files: ['04.jpg', '08.jpg', '13.jpg'],
            preschool: ['找到汤米，指一指。它在做什么？', '你想挑哪两张图，说一说汤米先做了什么，后来又做了什么？'],
            primary: ['从准备演出到故事结束，汤米经历了什么？按顺序讲给家人听。', '你觉得汤米在什么时候最紧张或最开心？哪条线索让你这么想？'],
        },
        '596_沃尔特·克兰故事集：小红帽': {
            files: ['02.jpg', '05.jpg', '08.jpg'],
            preschool: ['找一找小红帽，它要去哪里？', '指着图讲一讲：小红帽路上遇见了谁？后来呢？'],
            primary: ['小红帽要去哪里？路上发生了什么？用“先、后来、最后”把故事讲完整。', '选一个改变故事走向的举动，说说因为这个举动，后来发生了什么。'],
        },
    };

    function forBook(book) {
        if (!book || !Array.isArray(book.images)) return null;
        const allImages = [...new Set(book.images.map(image => image.file).filter(Boolean))];
        if (allImages.length < 3) return null;
        const generic = {
            title: book.title,
            preschool: ['指一指图里的人、动物或物品。你看见了什么？', '看着图说一说：先看到什么，后来呢？可以用动作演一演。'],
            primary: ['按书中顺序，用“先、接着、最后”介绍这些画面。', '挑一张你最喜欢的图，找出细节，说说它与前后画面有什么联系。'],
            // Page order is known; unseen source books may be nonfiction, so do not invent plots.
            images: [allImages[0], allImages[Math.floor(allImages.length/2)], allImages[allImages.length - 1]],
            pool: allImages.length > 5 ? allImages.slice(1,-1) : allImages,
        };
        if (!Object.prototype.hasOwnProperty.call(pilots, book.folder)) return generic;
        const pilot = pilots[book.folder];
        const positions = pilot.files.map(file => book.images.findIndex(image => image.file.split('/').pop() === file));
        if (positions.some((position, index) => position < 0 || (index > 0 && position <= positions[index - 1]))) return generic;
        return { ...pilot, title: book.title, images: positions.map(index => book.images[index].file) };
    }

    function shuffle(images) {
        const cards = [...images];
        for (let i = cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [cards[i], cards[j]] = [cards[j], cards[i]];
        }
        if (cards.every((image, index) => image === images[index])) cards.push(cards.shift());
        return cards;
    }

    function create(dialog, imageUrl) {
        const find = selector => dialog.querySelector(selector);
        const title = find('#retellTitle');
        const grid = find('#retellCards');
        const status = find('#retellStatus');
        const check = find('#retellCheck');
        const restart = find('#retellRestart');
        const story = find('#retellStory');
        const prompts = find('#retellPrompts');
        const ageButtons = [...dialog.querySelectorAll('[data-retell-age]')];
        const hint = document.createElement('button');
        hint.type = 'button'; hint.textContent = '给我一个线索';
        restart.after(hint);
        const another = document.createElement('button');
        another.type = 'button'; another.textContent = '换一组图'; hint.after(another);
        let age = 'preschool';
        let session;

        function renderPrompts() {
            for (const button of ageButtons) {
                button.setAttribute('aria-pressed', String(button.dataset.retellAge === age));
            }
            replaceChildren(prompts, session.activity[age].map(prompt => {
                const item = document.createElement('li');
                item.textContent = prompt;
                return item;
            }));
        }

        function renderSelection() {
            for (const [index, card] of session.cards.entries()) {
                const position = session.order.indexOf(card.file);
                card.button.disabled = session.loading > 0 || session.failed || session.finished;
                card.button.setAttribute('aria-pressed', String(position >= 0));
                card.button.setAttribute('aria-label', position < 0
                    ? `图片 ${index + 1}，未选择`
                    : `图片 ${index + 1}，排在第 ${position + 1} 个`);
                card.badge.textContent = position >= 0 ? String(position + 1) : '';
                card.badge.hidden = position < 0;
            }
            check.disabled = session.loading > 0 || session.failed || session.finished
                || session.order.length !== session.cards.length;
            hint.disabled = session.loading > 0 || session.failed || session.finished;
        }

        function start(activity) {
            const attempt = { activity, order: [], cards: [], loading: activity.images.length, failed: false, finished: false };
            session = attempt;
            story.hidden = true;
            check.hidden = false;
            restart.textContent = '重新排列';
            another.hidden = !activity.pool || activity.pool.length <= 3;
            status.textContent = '正在加载原书插图…';
            const cards = shuffle(activity.images).map(file => {
                const button = document.createElement('button');
                const img = document.createElement('img');
                const badge = document.createElement('span');
                button.type = 'button';
                button.className = 'retell-card';
                img.alt = '';
                badge.className = 'retell-order';
                badge.setAttribute('aria-hidden', 'true');
                button.append(img, badge);
                button.addEventListener('click', () => {
                    const position = attempt.order.indexOf(file);
                    if (position >= 0) attempt.order.splice(position, 1);
                    else attempt.order.push(file);
                    renderSelection();
                    status.textContent = `已排 ${attempt.order.length} / ${attempt.cards.length} 张`;
                });
                const settle = failed => {
                    if (session !== attempt) return;
                    attempt.loading--;
                    attempt.failed = attempt.failed || failed;
                    if (attempt.failed) status.textContent = '原书插图暂时无法读取。可以返回绘本，或点「重新排列」重试。';
                    else if (!attempt.loading) status.textContent = '点一下选图，再点已选的图可以撤回。';
                    renderSelection();
                };
                img.addEventListener('load', () => settle(false), { once: true });
                img.addEventListener('error', () => settle(true), { once: true });
                img.src = imageUrl(file);
                return { file, button, badge };
            });
            attempt.cards = cards;
            replaceChildren(grid, cards.map(card => card.button));
            renderSelection();
        }

        check.addEventListener('click', () => {
            if (!session.order.every((file, index) => file === session.activity.images[index])) {
                const prefix = session.order.findIndex((file, index) => file !== session.activity.images[index]);
                status.textContent = prefix ? `前 ${prefix} 张已经排对了！后面的再想一想，可以点已选的图撤回。` : '第一张还没放对。想想书中先出现了哪个画面，也可以要一个线索。';
                return;
            }
            const byFile = new Map(session.cards.map(card => [card.file, card]));
            session.cards = session.activity.images.map(file => byFile.get(file));
            grid.append(...session.cards.map(card => card.button));
            session.finished = true;
            session.cards.forEach(card=>card.button.classList.remove('retell-hint'));
            renderSelection();
            check.hidden = true;
            restart.textContent = '再排一次';
            status.textContent = '顺序排好了。看着图片讲给家人听吧！';
            renderPrompts();
            story.hidden = false;
            find('#retellStoryTitle').focus();
        });
        restart.addEventListener('click', () => start(session.activity));
        hint.addEventListener('click', () => {
            let next = session.order.findIndex((file,index)=>file!==session.activity.images[index]);
            if (next < 0) next = session.order.length;
            next = Math.min(next,session.cards.length-1);
            session.cards.forEach(card=>card.button.classList.toggle('retell-hint',card.file===session.activity.images[next]));
            status.textContent = `看看有金色边框的图，它应排在第 ${next+1} 张。点已选的图可以撤回。`;
        });
        another.addEventListener('click', () => {
            const activity = session.activity, pool = activity.pool;
            if (!pool) return;
            let selected = shuffle(pool).slice(0,3).sort((a,b)=>pool.indexOf(a)-pool.indexOf(b));
            if (selected.every((file,i)=>file===activity.images[i])) {
                const extra=pool.find(file=>!selected.includes(file));
                if(extra) selected=[selected[1],selected[2],extra].sort((a,b)=>pool.indexOf(a)-pool.indexOf(b));
            }
            start({...activity,images:selected});
        });
        for (const button of ageButtons) {
            button.addEventListener('click', () => {
                age = button.dataset.retellAge;
                renderPrompts();
            });
        }
        dialog.addEventListener('close', () => {
            if (dialog.open) return;
            session = null;
            replaceChildren(grid, []);
        });

        return {
            open(activity) {
                if (dialog.open) return;
                find('#retellBook').textContent = activity.title;
                start(activity);
                dialog.showModal();
                title.focus();
            },
            close() { if (dialog.open) dialog.close(); },
        };
    }

    return { forBook, create };
})();
