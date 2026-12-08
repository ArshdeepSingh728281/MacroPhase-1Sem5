import { Navigate, Route, Routes } from 'react-router-dom'
import Index from './pages/Index.jsx'
import MyMeals from './pages/MyMeals.jsx'
import SearchFoods from './pages/SearchFoods.jsx'
import Profile from './pages/Profile.jsx'
import "./App.css"
import Questionnaire from './pages/Questionnaire.jsx'


function App() {
  return (
    <>
      {/* <nav aria-label="Pages">
        <Link to="/index">index</Link>{' '}
        <Link to="/my-meals">my-meals</Link>{' '}
        <Link to="/search-foods">search-foods</Link>{' '}
        <Link to="/profile">profile</Link>
      </nav> */}
      <main>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/index" element={<Index />} />
          <Route path="/my-meals" element={<MyMeals />} />
          <Route path="/search-foods" element={<SearchFoods />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/questionare" element={<Questionnaire />} />
          {/* <Route path="*" element={<Navigate to="/" replace />} /> */}
        </Routes>
      </main>
    </>
  )
}

export default App
