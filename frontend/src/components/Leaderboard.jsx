
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import ClubArt from './ClubArt';

const names = [
  'Rahul', 'Amit', 'Rohit', 'Vikas', 'Deepak',
  'Suresh', 'Ravi', 'Karan', 'Akash', 'Manish',
  'Arjun', 'Mohit', 'Sachin', 'Vivek', 'Rajesh',
  'Sanjay', 'Abhishek', 'Ankit', 'Nikhil', 'Varun',
  'Harsh', 'Yash', 'Aditya', 'Gaurav', 'Pankaj',
  'Rakesh', 'Mukesh', 'Dinesh', 'Mahesh', 'Naresh',
  'Pradeep', 'Sunil', 'Vinod', 'Ashish', 'Sumit',
  'Rajat', 'Tarun', 'Nitin', 'Kapil', 'Kunal',
  'Shubham', 'Sahil', 'Pranav', 'Mayank', 'Dev',
  'Rishabh', 'Ayush', 'Siddharth', 'Tushar', 'Hemant',
  'Lokesh', 'Nitesh', 'Jitendra', 'Bhavesh', 'Chirag',
  'Dhruv', 'Parth', 'Krishna', 'Aman', 'Sameer',

  'Priya', 'Neha', 'Pooja', 'Anjali', 'Sneha',
  'Riya', 'Nisha', 'Komal', 'Simran', 'Payal',
  'Meena', 'Kavita', 'Sunita', 'Anita', 'Rekha',
  'Aarti', 'Swati', 'Shreya', 'Sakshi', 'Muskan',
  'Khushi', 'Divya', 'Isha', 'Tanya', 'Ritika',
  'Palak', 'Nandini', 'Radhika', 'Vaishnavi', 'Ayesha',
  'Sana', 'Zoya', 'Fatima', 'Alisha', 'Hina',
  'Sonal', 'Monika', 'Rashmi', 'Pallavi', 'Shivani',
  'Jyoti', 'Priti', 'Ruchi', 'Bhavna', 'Garima',
  'Tanvi', 'Mahi', 'Avni', 'Diya', 'Ishita',
  'Anushka', 'Kritika', 'Mahima', 'Shruti', 'Chhavi',
  'Srishti', 'Kajal', 'Rupali', 'Preeti', 'Aditi',

  'James', 'Emma', 'Oliver', 'Sophia', 'Liam',
  'Olivia', 'Noah', 'Isabella', 'Lucas', 'Mia'
];

const medals = ['st', 'nd', 'rd'];

const VISIBLE_COUNT = 9;
const UPDATE_INTERVAL = 5000;
const ENTRY_EVERY = 4;

// Simulated prize configuration
const MIN_PRIZE = 50000;
const MAX_PRIZE = 1000000;
const PRIZE_STEP = 50000;

const PRIZE_LEVELS =
  Math.floor((MAX_PRIZE - MIN_PRIZE) / PRIZE_STEP) + 1;

function Avatar({ index, crowned = false }) {
  const avatarIndex = index % 9;
  const column = avatarIndex % 3;
  const row = Math.floor(avatarIndex / 3);

  return (
    <span
      className="rank-avatar"
      aria-hidden="true"
      style={{
        backgroundPosition: `${column * 50}% ${row * 50}%`,
        backgroundRepeat: 'no-repeat'
      }}
    >
      {crowned && <ClubArt kind="crown" />}
    </span>
  );
}

function getNextRanking(previous) {
  const updated = [...previous.ranking];
  const tick = previous.tick + 1;

  let nextPlayer = previous.nextPlayer;

  if (tick % ENTRY_EVERY === 0) {

    // Find a player who is not already visible
    let incoming = nextPlayer % names.length;

    while (updated.includes(incoming)) {
      incoming = (incoming + 1) % names.length;
    }

    updated[VISIBLE_COUNT - 1] = incoming;

    nextPlayer = (incoming + 1) % names.length;

  } else {

    // Gradually change neighbouring positions
    const position = Math.floor(
      Math.random() * (VISIBLE_COUNT - 1)
    );

    [updated[position], updated[position + 1]] = [
      updated[position + 1],
      updated[position]
    ];
  }

  return {
    ranking: updated,
    nextPlayer,
    tick
  };
}

export default function Leaderboard() {
  const reduced = useReducedMotion();

  const [state, setState] = useState(() => ({
    ranking: Array.from(
      { length: VISIBLE_COUNT },
      (_, index) => index
    ),
    nextPlayer: VISIBLE_COUNT,
    tick: 0
  }));

  useEffect(() => {
    const timer = setInterval(() => {

      if (document.hidden) return;

      setState(previous => getNextRanking(previous));

    }, UPDATE_INTERVAL);

    return () => clearInterval(timer);
  }, []);

  // First prize increases from 50,000 to 10 lakh.
  // After reaching 10 lakh, restart from 50,000.
  const firstPrize =
    MIN_PRIZE +
    (state.tick % PRIZE_LEVELS) * PRIZE_STEP;

  const rows = state.ranking.map((index, place) => {

    const amount = Math.round(
      firstPrize * Math.pow(0.8, place)
    );

    return {
      index,
      player: names[index],
      prize: '₹ ' + amount.toLocaleString('en-IN')
    };
  });

  const animation = {
    layout: reduced ? false : 'position',
    initial: false,
    animate: {
      opacity: 1,
      y: 0
    },
    transition: {
      layout: {
        duration: reduced ? 0 : 0.65,
        ease: 'easeInOut'
      }
    }
  };

  const amountStyle = {
    fontWeight: 400,
    letterSpacing: '0.1px'
  };

  return (
    <section
      className="club-ranking"
      aria-label="Simulated leaderboard"
    >
      <img
        className="ranking-banner"
        src="/images/leaderboard/banner.webp"
        alt="Jackpot · KHELV CLUB"
        loading="lazy"
      />

      <section className="ranking-chart">

        <h3 className="ranking-heading">
          Simulated leaderboard
        </h3>

        <p className="ranking-note">
          Fictional players · Demo coins only
        </p>

        <ol className="ranking-stage">

          {rows.slice(0, 3).map((row, i) => (
            <motion.li
              {...animation}
              className="ranking-place"
              key={row.index}
            >
              <Avatar
                index={row.index}
                crowned
              />

              <span className="rank-name">
                {row.player}
              </span>

              <div className="rank-medal">

                {i + 1}

                <small>
                  {medals[i]}
                </small>

                <strong style={amountStyle}>
                  {row.prize}
                </strong>

              </div>

            </motion.li>
          ))}

        </ol>

        <ol className="ranking-list" start={4}>

          {rows.slice(3).map((row, i) => (
            <motion.li
              {...animation}
              className="ranking-row"
              key={row.index}
            >
              <span className="rank-chip">
                {i + 4}
              </span>

              <Avatar index={row.index} />

              <b style={{ fontWeight: 500 }}>
                {row.player}
              </b>

              <strong style={amountStyle}>
                {row.prize}
              </strong>

            </motion.li>
          ))}

        </ol>

      </section>
    </section>
  );
}
