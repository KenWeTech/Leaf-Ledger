const phrases = [
  "Why not give this beauty a try?",
  "Your next leafy companion awaits:",
  "Feeling adventurous? Here’s a strain you might vibe with:",
  "A little green inspiration for your next session:",
  "Pulled from the ether just for you...",
  "The herb oracle has spoken:",
  "Destiny rolls the dice… and here’s your strain 🎲🌿",
  "Summoned from the garden of possibilities:",
  "✨ Random Bud Drop! ✨",
  "Your surprise strain of the moment:",
  "This one’s calling your name:",
  "Hand-picked by fate (and a little JavaScript):",
  "🍀 Algorithm-approved: your random strain pick",
  "The database whispered this one to us:",
  "RNG gods have chosen wisely:",
  "Let the leaf choose you 🍃",
  "Stillness brings the next discovery:",
  "A fresh path, guided by green wisdom:",
  "Today's toke of destiny is...",
  "Take a hit of randomness:",
  "Buds be like: ‘pick me!’ 🌱",
  "One puff closer to the perfect match:",
  "Your herbal destiny has arrived:",
  "Out of the grinder of fate comes...",
  "One strain to rule them all... maybe this one:",
  "🔥 This bud’s for you:",
  "The stash gods have spoken:",
  "Picked from the jar of randomness:",
  "Today’s featured flora:",
  "💨 Smoke signals say try this:",
  "A nug of fortune, rolled just for you:",
  "Fresh from the digital dispensary:",
  "Welcome to your next botanical adventure:",
  "Next stop on the strain train 🚂🌿:",
  "From the vaults of verdant vibes:",
  "Discovered deep in the bud files:",
  "Next up on your sesh playlist: this tasty strain 🎶🌱",
  "This one’s calling your name… 🌬️🔥",
  "Feelin’ lucky? 🍀 This strain might be your vibe.",
  "Roll into something new with this pick 🌿✨",
  "Fresh from the stash—give this strain a try 🌳💨",
  "A bud worth your buzz 🌿🔊",
  "Your next toke-tastic match has arrived 💘🍃",
  "Let this leafy legend spark your curiosity 🔥🌿",
  "We think this nug’s got your name on it 💚🪴",
  "Now playing: your next favorite strain 🎧🌿",
  "Vibe check complete. Try this next hit 🎵💨",
  "Time to unwind? This one’s your mellow muse 🛋️💨",
  "Kick back and let this strain set the vibe 🌅🌿",
  "Float into your next chill session with this leafy companion ☁️🪴",
  "Smooth, serene, and ready to roll 💆‍♂️💚",
  "Curious mind? This strain might just open new doors 🧠✨",
  "Explore your senses—this bud’s got stories to tell 🌌🍃",
  "Your next botanical adventure starts here 🌿🔍",
  "Ready to spark something new? Here’s your next trip 💭🔥",
  "Your next leafy treat is served 🍬🌱",
  "One puff of this and you might just dance with the couch 💃🛋️",
  "This strain slaps harder than grandma’s mashed potatoes 🥔💥",
  "Warning: this bud may cause spontaneous good vibes 🚨😎",
  "Once upon a puff… this strain took center stage 📜🌿",
  "In a world of strains… one stood out above the rest 🌍🔥",
  "Your next chapter begins with a spark 📖💨"
];


const phraseEl = document.getElementById("random-phrase");
const randomIndex = Math.floor(Math.random() * phrases.length);
phraseEl.textContent = phrases[randomIndex];

fetch('/api/feeling-lucky')
	.then(res => {
		if (!res.ok) throw new Error("No lucky strain found");
		return res.json();
	})
	.then(strain => {
		const container = document.getElementById('lucky-result');
		
		  const effectsHTML = (strain.effects || '')
			.split(',')
			.map(e => e.trim())
			.filter(Boolean)
			.map((e, i) => `<span class="tag tag-${i % 5}">${e}</span>`)
			.join(' ') || '<span class="tag tag-0">None</span>';
		container.innerHTML = `
			<div class="lucky-card">
				<h2>${strain.name}</h2>
				<p><strong>Type:</strong> ${strain.type}</p>
				<p><strong>THC:</strong> ${strain.thc_percent}% | <strong>CBD:</strong> ${strain.cbd_percent}%</p>
				<p><strong>Effects:</strong> ${effectsHTML}</p>
				<p><strong>Storage:</strong> ${strain.storage_location || 'Unknown'}</p>
				<p><strong>Available:</strong> ${strain.total_current_quantity ?? 0}g</p>
				${strain.last_used ? `<p><strong>Last used:</strong> ${new Date(strain.last_used).toLocaleDateString()}</p>` : ''}
			</div>
		`;
	})
	.catch(err => {
		console.error('Feeling lucky error:', err);
		document.getElementById('lucky-result').innerHTML = '<p class="alert-error">No suitable strain found.</p>';
	});
