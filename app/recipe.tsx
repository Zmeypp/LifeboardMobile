import { memo, useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Label, palettes, useUI } from "../components/ui";
import type { Meal } from "../lib/companion";

type Palette = (typeof palettes)[keyof typeof palettes];

// The scrollable body has no subscription to the synchronization context.
// A network refresh can update the footer without remounting this native view.
const RecipeBody = memo(function RecipeBody({meal, baseUrl, p, ingredientsTitle, preparationTitle}: {
  meal: Meal;
  baseUrl?: string;
  p: Palette;
  ingredientsTitle: string;
  preparationTitle: string;
}) {
  const card = { ...styles.card, backgroundColor: p.card, borderColor: p.border };
  const [guided,setGuided]=useState(false),[stepIndex,setStepIndex]=useState(0);
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator
      keyboardShouldPersistTaps="handled"
    >
      {!!baseUrl && !!meal.image && <Image source={{uri:baseUrl+meal.image}} style={[styles.image,{backgroundColor:p.card}]} />}
      <Text style={[styles.title,{color:p.fg}]}>{meal.title}</Text>
      <Text style={[styles.body,{color:p.muted}]}>{meal.description}</Text>
      <View style={card}>
        <Text style={[styles.heading,{color:p.fg}]}>{ingredientsTitle}</Text>
        {meal.ingredients.map((i,n)=><Text key={n} style={[styles.body,{color:p.fg}]}>{i.quantity} {i.unit} · {i.name}</Text>)}
      </View>
      <View style={card}>
        <Text style={[styles.heading,{color:p.fg}]}>{preparationTitle}</Text>
        <Button secondary title={guided?"Toutes les étapes":"Mode cuisine • étape par étape"} onPress={()=>setGuided(v=>!v)}/>
        {guided?<><Text style={[styles.number,{color:p.accent}]}>{stepIndex+1}/{meal.steps.length}</Text><Text style={[styles.body,{color:p.fg}]}>{meal.steps[stepIndex]}</Text><View style={{flexDirection:"row",gap:8}}><Button title="Précédent" secondary disabled={stepIndex===0} onPress={()=>setStepIndex(n=>n-1)}/><Button title="Suivant" disabled={stepIndex>=meal.steps.length-1} onPress={()=>setStepIndex(n=>n+1)}/></View></>:meal.steps.map((step,n)=><View key={n} style={styles.step}><Text style={[styles.number,{color:p.accent}]}>{n+1}</Text><Text style={[styles.body,{color:p.fg,flex:1}]}>{step}</Text></View>)}
        <Button title="Minuteries" icon="timer" secondary onPress={()=>router.push({pathname:"/timers",params:{title:meal.title}})}/>
      </View>
    </ScrollView>
  );
});

function closeRecipe() {
  if (router.canGoBack()) router.back();
  else router.replace("/meals");
}

function RecipeScreen({id}:{id:string}) {
  const {p,t,state,view,mutate}=useUI();
  const historical=view.history?.find(m=>m.id===id);
  const live=view.meals.find(m=>m.id===id);
  // Keep the content of an open recipe stable across synchronizations.
  const [opened,setOpened]=useState<Meal|undefined>(()=>live??historical);
  useEffect(()=>{if(!opened&&(live??historical))setOpened(live??historical);},[opened,live,historical]);

  return <SafeAreaView style={[styles.screen,{backgroundColor:p.bg}]}>
    <View style={styles.header}>
      <Button title={t("Fermer")} icon="arrow-back" secondary onPress={closeRecipe}/>
    </View>
    {opened ? <RecipeBody meal={opened} baseUrl={state.pair?.baseUrl} p={p} ingredientsTitle={t("Ingrédients")} preparationTitle={t("Préparation")}/> : <View style={styles.empty}><Label muted>{t("Aucune recette synchronisée")}</Label></View>}
    {opened&&live&&<View style={[styles.footer,{borderTopColor:p.border,backgroundColor:p.bg}]}>
      <Button title={t(live.cooked?"Remettre dans mes choix":"Marquer comme cuisiné")} icon="checkmark" onPress={()=>{mutate({kind:"meal.set",itemId:live.id,cooked:!live.cooked});closeRecipe();}}/>
    </View>}
    {historical&&<View style={[styles.footer,{borderTopColor:p.border,backgroundColor:p.bg,gap:6}]}><View style={{flexDirection:"row",justifyContent:"space-around"}}>{[1,2,3,4,5].map(n=><Text key={n} accessibilityRole="button" onPress={()=>mutate({kind:"recipe.rate",itemId:id,rating:n})} style={{color:p.accent,fontSize:30,padding:5}}>{n<=historical.rating?"★":"☆"}</Text>)}</View><Button secondary title={historical.favorite?"♥ Favori":"♡ Ajouter aux favoris"} onPress={()=>mutate({kind:"recipe.favorite",itemId:id,favorite:!historical.favorite})}/><Button title="Ajouter aux envies" onPress={()=>{mutate({kind:"wish.add",name:historical.title.slice(0,100)});closeRecipe();}}/></View>}
  </SafeAreaView>;
}

export default function RecipeRoute() {
  const params=useLocalSearchParams<{id?:string|string[]}>();
  const id=typeof params.id==="string"?params.id:"";
  return <RecipeScreen key={id} id={id}/>;
}

const styles=StyleSheet.create({
  screen:{flex:1},
  header:{paddingHorizontal:20,paddingTop:10,paddingBottom:8},
  scroll:{flex:1},
  content:{paddingHorizontal:20,paddingTop:12,paddingBottom:28,gap:16},
  footer:{paddingHorizontal:20,paddingTop:10,paddingBottom:12,borderTopWidth:1},
  image:{width:"100%",height:210,borderRadius:20},
  title:{fontSize:30,fontWeight:"800",lineHeight:38},
  heading:{fontSize:20,fontWeight:"700"},
  body:{fontSize:16,lineHeight:24},
  number:{fontSize:19,fontWeight:"800"},
  step:{flexDirection:"row",gap:12,alignItems:"flex-start"},
  card:{borderRadius:22,borderWidth:1,padding:16,gap:12},
  empty:{flex:1,padding:20},
});
